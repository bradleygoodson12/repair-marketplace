import { reportAdminError } from '@/lib/admin-alerts';
import { extractRepairItemsFromPdf } from '@/lib/anthropic';
import { extractPagePhotos, uploadExtractedPhoto } from '@/lib/pdf-photos';
import { prisma } from '@/lib/prisma';

const NO_ITEMS_FOUND_MESSAGE = "We couldn't find any repair items in that document.";

// The actual PDF analysis for a RepairDocument — pulled out of
// api/repair-documents/route.ts so the inspector-upload path
// (api/inspector/repair-documents/route.ts) can run the exact same
// extraction without duplicating it. Who the document belongs to
// (customerId) is irrelevant here; this only ever reads the file at
// `fileUrl` and writes line items back onto `documentId`. Callers run this
// inside `after()` — same reasoning as before: Claude can take well past a
// normal request/response cycle on a multi-page PDF.
export async function runRepairDocumentExtraction(documentId: string, fileUrl: string): Promise<void> {
  const categories = await prisma.category.findMany({ select: { id: true, slug: true, name: true } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  const fallbackCategory = categoryBySlug.get('handyman') ?? categories[0];

  try {
    const extracted = await extractRepairItemsFromPdf(fileUrl, categories);

    if (extracted.items.length === 0) {
      throw new Error(NO_ITEMS_FOUND_MESSAGE);
    }

    // Best-effort: pull the actual photo(s) off each referenced page and
    // pre-attach them, so the customer doesn't have to re-photograph or
    // re-upload something that's already sitting right there in the report
    // they just uploaded. Never lets a problem here (a malformed PDF, a
    // blob fetch hiccup, an unpdf error) block the item extraction that
    // already works today -- on any failure every item just falls back to
    // its current, fully-functional behavior of an empty photoUrls the
    // customer can fill in themselves.
    const photoUrlsByItemIndex = new Map<number, string[]>();
    try {
      const itemsByPage = new Map<number, number[]>();
      extracted.items.forEach((item, index) => {
        itemsByPage.set(item.pageNumber, [...(itemsByPage.get(item.pageNumber) ?? []), index]);
      });

      const pdfResponse = await fetch(fileUrl);
      if (!pdfResponse.ok) throw new Error(`Could not re-fetch the PDF (status ${pdfResponse.status}).`);
      const pdfBytes = await pdfResponse.arrayBuffer();

      const photosByPage = await extractPagePhotos(pdfBytes, [...itemsByPage.keys()]);

      for (const [pageNumber, itemIndexes] of itemsByPage) {
        const pagePhotos = photosByPage.get(pageNumber);
        if (!pagePhotos || pagePhotos.length === 0) continue;

        if (itemIndexes.length === 1) {
          // Only one finding on this page -- every photo found on it is
          // fairly attributed to it, whether there's one or several.
          const urls = await Promise.all(
            pagePhotos.map((photo) => uploadExtractedPhoto(documentId, pageNumber, photo.indexOnPage, photo.data)),
          );
          photoUrlsByItemIndex.set(itemIndexes[0], urls);
          continue;
        }

        // Multiple findings share this page -- only attach a photo to a
        // finding Claude could confidently point at one by position; an
        // item left unmatched here just keeps today's empty-photoUrls
        // behavior rather than risking the wrong photo on the wrong
        // finding.
        for (const itemIndex of itemIndexes) {
          const wantedIndex = extracted.items[itemIndex].imageIndexOnPage;
          if (wantedIndex === null || wantedIndex === undefined) continue;
          const photo = pagePhotos.find((p) => p.indexOnPage === wantedIndex);
          if (!photo) continue;
          const url = await uploadExtractedPhoto(documentId, pageNumber, photo.indexOnPage, photo.data);
          photoUrlsByItemIndex.set(itemIndex, [url]);
        }
      }
    } catch (error) {
      await reportAdminError('repair-documents:extract-photos', error, { documentId });
    }

    // Plain stdout log (not an admin alert -- this is the expected/healthy
    // path, not an error) so results are inspectable in Vercel's runtime
    // logs without a DB query: how many items this document produced, how
    // many pages had a qualifying photo, and how many items actually got
    // one auto-attached.
    console.log(
      `[repair-documents] doc=${documentId} items=${extracted.items.length} itemsWithPhoto=${photoUrlsByItemIndex.size} pagesReferenced=${new Set(extracted.items.map((i) => i.pageNumber)).size}`,
    );

    await prisma.$transaction([
      prisma.repairDocument.update({
        where: { id: documentId },
        data: {
          status: 'READY',
          extractedAddressLine1: extracted.propertyAddressLine1 ?? null,
          extractedCity: extracted.propertyCity ?? null,
          extractedState: extracted.propertyState ?? null,
          extractedZip: extracted.propertyZip ?? null,
        },
      }),
      prisma.repairLineItem.createMany({
        data: extracted.items.map((item, index) => {
          const matched = categoryBySlug.get(item.categorySlug) ?? fallbackCategory;
          return {
            repairDocumentId: documentId,
            rawText: item.description,
            title: item.title,
            description: item.description,
            suggestedCategoryId: matched?.id ?? null,
            categoryId: matched?.id ?? null,
            pageNumber: item.pageNumber,
            photoUrls: photoUrlsByItemIndex.get(index) ?? [],
          };
        }),
      }),
    ]);
  } catch (error) {
    await prisma.repairDocument.update({
      where: { id: documentId },
      data: {
        status: 'FAILED',
        errorMessage: error instanceof Error ? error.message : 'Analysis failed.',
      },
    });

    // A document with nothing extractable is an expected outcome the
    // uploader sees directly, not a bug — only alert on anything else
    // (API/network failures, a bad response shape, a DB error).
    const expected = error instanceof Error && error.message === NO_ITEMS_FOUND_MESSAGE;
    if (!expected) {
      await reportAdminError('repair-documents:extract', error, { documentId });
    }
  }
}
