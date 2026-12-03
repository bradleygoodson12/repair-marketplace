import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { reportAdminError } from '@/lib/admin-alerts';
import { isOwnBlobUrl } from '@/lib/attachments';
import { authOptions } from '@/lib/auth';
import { extractRepairItemsFromPdf } from '@/lib/anthropic';
import { extractPagePhotos, uploadExtractedPhoto } from '@/lib/pdf-photos';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';

const NO_ITEMS_FOUND_MESSAGE = "We couldn't find any repair items in that document.";

// Claude can take well past a normal request/response cycle to read and
// analyze a multi-page PDF. Rather than make the agent stare at a spinner
// for up to a minute, the route returns as soon as the document row exists
// and runs the actual analysis in the background via `after()` — the
// review page polls for READY/FAILED instead.
export const maxDuration = 60;

const blobUrl = z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.');

const schema = z.object({
  fileUrl: blobUrl,
  filename: z.string().min(1),
  supportingDocumentUrls: z.array(blobUrl).default([]),
  // Inspector referral slug, if this upload came in via an inspector's link
  // (see InspectorPartner) — resolved below rather than trusted as-is, since
  // it's just a query param anyone could edit.
  inspectorRef: z.string().nullish(),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'CUSTOMER') {
    return NextResponse.json({ error: 'Only customers can upload a repair document.' }, { status: 403 });
  }

  // Each upload triggers a multi-page document analysis call to Anthropic —
  // the most expensive AI call in the app, so this gets the tightest cap.
  const allowed = await checkRateLimit(`repair-document:${session.user.id}`, 10, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many document uploads. Try again in a bit.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { fileUrl, filename, supportingDocumentUrls, inspectorRef } = parsed.data;

  const inspector = inspectorRef
    ? await prisma.inspectorPartner.findUnique({ where: { slug: inspectorRef, active: true } })
    : null;

  const document = await prisma.repairDocument.create({
    data: {
      customerId: session.user.id,
      fileUrl,
      originalFilename: filename,
      supportingDocumentUrls,
      status: 'PROCESSING',
      referredByInspectorId: inspector?.id ?? null,
    },
  });

  after(async () => {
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
              pagePhotos.map((photo) => uploadExtractedPhoto(document.id, pageNumber, photo.indexOnPage, photo.data)),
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
            const url = await uploadExtractedPhoto(document.id, pageNumber, photo.indexOnPage, photo.data);
            photoUrlsByItemIndex.set(itemIndex, [url]);
          }
        }
      } catch (error) {
        await reportAdminError('repair-documents:extract-photos', error, { documentId: document.id });
      }

      // Plain stdout log (not an admin alert -- this is the expected/healthy
      // path, not an error) so results are inspectable in Vercel's runtime
      // logs without a DB query: how many items this document produced, how
      // many pages had a qualifying photo, and how many items actually got
      // one auto-attached.
      console.log(
        `[repair-documents] doc=${document.id} items=${extracted.items.length} itemsWithPhoto=${photoUrlsByItemIndex.size} pagesReferenced=${new Set(extracted.items.map((i) => i.pageNumber)).size}`,
      );

      await prisma.$transaction([
        prisma.repairDocument.update({
          where: { id: document.id },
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
              repairDocumentId: document.id,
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
        where: { id: document.id },
        data: {
          status: 'FAILED',
          errorMessage: error instanceof Error ? error.message : 'Analysis failed.',
        },
      });

      // A document with nothing extractable is an expected outcome the
      // customer sees directly, not a bug — only alert on anything else
      // (API/network failures, a bad response shape, a DB error).
      const expected = error instanceof Error && error.message === NO_ITEMS_FOUND_MESSAGE;
      if (!expected) {
        await reportAdminError('repair-documents:extract', error, { documentId: document.id });
      }
    }
  });

  return NextResponse.json({ id: document.id });
}
