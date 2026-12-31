import { reportAdminError } from '@/lib/admin-alerts';
import { extractRepairItemsFromPdf } from '@/lib/anthropic';
import { extractPagePhotos, uploadExtractedPhoto } from '@/lib/pdf-photos';
import { prisma } from '@/lib/prisma';

const NO_ITEMS_FOUND_MESSAGE = "We couldn't find any repair items in that document.";
const STALE_PROCESSING_MESSAGE = 'This took too long to analyze. Please try uploading again.';

// How long a document can sit in PROCESSING before the review page gives up
// on it instead of polling forever. Comfortably past both upload routes'
// own maxDuration (see api/repair-documents/route.ts) so a document that's
// genuinely still being analyzed is never marked failed out from under it —
// this only ever fires for a document the platform already killed mid-run
// (a hard runtime timeout is not a catchable JS error, so the try/catch
// below that normally marks a failure never gets to run).
export const STALE_PROCESSING_MS = 15 * 60 * 1000;

// Called by the review pages (customer and inspector) whenever they find a
// document still PROCESSING — self-heals a document orphaned by a platform
// timeout into a normal FAILED state the existing UI already knows how to
// show (with its "try again" link), rather than leaving the uploader
// staring at an endless spinner.
export async function resolveStaleProcessing<T extends { id: string; status: string; createdAt: Date; errorMessage: string | null }>(
  document: T,
): Promise<{ status: string; errorMessage: string | null }> {
  if (document.status !== 'PROCESSING' || Date.now() - document.createdAt.getTime() < STALE_PROCESSING_MS) {
    return { status: document.status, errorMessage: document.errorMessage };
  }

  await prisma.repairDocument.update({
    where: { id: document.id },
    data: { status: 'FAILED', errorMessage: STALE_PROCESSING_MESSAGE },
  });

  return { status: 'FAILED', errorMessage: STALE_PROCESSING_MESSAGE };
}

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

  const startedAt = Date.now();

  // Independent of the Claude call below (same file, but nothing here reads
  // its result) -- started immediately so the download overlaps with
  // Claude's own analysis time instead of adding on top of it once that
  // call returns. Only matters on success; a failure here is handled where
  // it's actually used, below.
  const pdfBytesPromise = fetch(fileUrl).then(async (res) => {
    if (!res.ok) throw new Error(`Could not re-fetch the PDF (status ${res.status}).`);
    return res.arrayBuffer();
  });
  // A rejection here is only ever handled below, where the result is
  // actually used -- but when extraction finds no items, that code is
  // never reached, which would otherwise leave this rejection unhandled.
  pdfBytesPromise.catch(() => {});

  try {
    const claudeStartedAt = Date.now();
    const extracted = await extractRepairItemsFromPdf(fileUrl, categories);
    const claudeMs = Date.now() - claudeStartedAt;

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
    const photosStartedAt = Date.now();
    try {
      const itemsByPage = new Map<number, number[]>();
      extracted.items.forEach((item, index) => {
        itemsByPage.set(item.pageNumber, [...(itemsByPage.get(item.pageNumber) ?? []), index]);
      });

      const pdfBytes = await pdfBytesPromise;
      const photosByPage = await extractPagePhotos(pdfBytes, [...itemsByPage.keys()]);

      await Promise.all(
        [...itemsByPage].map(async ([pageNumber, itemIndexes]) => {
          const pagePhotos = photosByPage.get(pageNumber);
          if (!pagePhotos || pagePhotos.length === 0) return;

          if (itemIndexes.length === 1) {
            // Only one finding on this page -- every photo found on it is
            // fairly attributed to it, whether there's one or several.
            const urls = await Promise.all(
              pagePhotos.map((photo) => uploadExtractedPhoto(documentId, pageNumber, photo.indexOnPage, photo.data)),
            );
            photoUrlsByItemIndex.set(itemIndexes[0], urls);
            return;
          }

          // Multiple findings share this page -- only attach a photo to a
          // finding Claude could confidently point at one by position; an
          // item left unmatched here just keeps today's empty-photoUrls
          // behavior rather than risking the wrong photo on the wrong
          // finding.
          await Promise.all(
            itemIndexes.map(async (itemIndex) => {
              const wantedIndex = extracted.items[itemIndex].imageIndexOnPage;
              if (wantedIndex === null || wantedIndex === undefined) return;
              const photo = pagePhotos.find((p) => p.indexOnPage === wantedIndex);
              if (!photo) return;
              const url = await uploadExtractedPhoto(documentId, pageNumber, photo.indexOnPage, photo.data);
              photoUrlsByItemIndex.set(itemIndex, [url]);
            }),
          );
        }),
      );
    } catch (error) {
      await reportAdminError('repair-documents:extract-photos', error, { documentId });
    }

    // Plain stdout log (not an admin alert -- this is the expected/healthy
    // path, not an error) so results — and, importantly, the actual time
    // each stage took — are inspectable in Vercel's runtime logs without a
    // DB query. There's no telemetry yet on how these durations scale with
    // document size/page count, so this is what that data comes from.
    console.log(
      `[repair-documents] doc=${documentId} items=${extracted.items.length} itemsWithPhoto=${photoUrlsByItemIndex.size} pagesReferenced=${new Set(extracted.items.map((i) => i.pageNumber)).size} claudeMs=${claudeMs} photosMs=${Date.now() - photosStartedAt} totalMs=${Date.now() - startedAt}`,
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
