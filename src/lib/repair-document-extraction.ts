import { reportAdminError } from '@/lib/admin-alerts';
import { extractRepairItemsFromPdf } from '@/lib/anthropic';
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
export const STALE_PROCESSING_MS = 10 * 60 * 1000;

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

  try {
    const extracted = await extractRepairItemsFromPdf(fileUrl, categories);
    const claudeMs = Date.now() - startedAt;

    if (extracted.items.length === 0) {
      throw new Error(NO_ITEMS_FOUND_MESSAGE);
    }

    // Text only — no per-item photo auto-attachment. That was tried and
    // dropped: there's no reliable way for Claude to tell which embedded
    // image on a page belongs to which finding, so a photo was often either
    // missing or attached to the wrong item. The full report is already
    // attached to every request this item becomes (see
    // api/repair-documents/[id]/submit/route.ts), alongside a "Referenced
    // on page N" pointer (requests/[id]/page.tsx) built from pageNumber
    // below — the pro opens the report themselves to see any photo, which
    // is both more reliable and asks much less of this analysis pass.

    // Plain stdout log (not an admin alert -- this is the expected/healthy
    // path, not an error) so results — and, importantly, how long the
    // analysis actually took — are inspectable in Vercel's runtime logs
    // without a DB query.
    console.log(
      `[repair-documents] doc=${documentId} items=${extracted.items.length} pagesReferenced=${new Set(extracted.items.map((i) => i.pageNumber)).size} claudeMs=${claudeMs}`,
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
        data: extracted.items.map((item) => {
          const matched = categoryBySlug.get(item.categorySlug) ?? fallbackCategory;
          return {
            repairDocumentId: documentId,
            rawText: item.description,
            title: item.title,
            description: item.description,
            suggestedCategoryId: matched?.id ?? null,
            categoryId: matched?.id ?? null,
            pageNumber: item.pageNumber,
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
