import { sendDocumentEngagementReportEmail, type DocumentEngagementRow } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { formatQuoteAmount } from '@/lib/utils';

// Consistent with the bounded batches used elsewhere in this cron (see
// check-stale-bids) rather than an unbounded scan.
const BATCH_LIMIT = 200;
const REPORT_DELAY_MS = 24 * 60 * 60 * 1000;

/**
 * Once a day (see api/cron/check-stale-bids), checks every submitted repair
 * document against the 24-hours-since-submission mark and, the first time
 * one crosses it, emails every admin a quick activity check-in: how many of
 * its extracted items actually got sent to pros, how many quotes came in on
 * each, and which have none yet. Lets an admin spot a document that's
 * getting no traction (no pros in that category/area, a bad category match,
 * etc.) well before a customer would think to complain.
 *
 * Only counts quotes and request status -- there's no view/click tracking
 * anywhere in the app yet, so "was this item looked at" isn't something
 * this can answer. Tracked per document (engagementReportSentAt), so this
 * never re-sends for the same document on a later run.
 *
 * Because the Hobby plan caps Vercel Cron to once a day, this doesn't fire
 * at exactly the 24-hour mark -- it fires the next time the daily cron
 * runs after that mark has passed, so anywhere from 24 to ~48 hours after
 * submission depending on time of day.
 */
export async function sendDocumentEngagementReports(): Promise<number> {
  const cutoff = new Date(Date.now() - REPORT_DELAY_MS);

  const pending = await prisma.repairDocument.findMany({
    where: { status: 'SUBMITTED', submittedAt: { lte: cutoff }, engagementReportSentAt: null },
    take: BATCH_LIMIT,
    include: {
      customer: { select: { name: true } },
      lineItems: {
        include: {
          category: true,
          serviceRequest: { include: { quotes: true, property: true } },
        },
        orderBy: { pageNumber: 'asc' },
      },
    },
  });
  if (pending.length === 0) return 0;

  // Marked processed regardless of whether there's anything worth emailing
  // about — a document with nothing sent should never be reconsidered on a
  // later run.
  await prisma.repairDocument.updateMany({
    where: { id: { in: pending.map((d) => d.id) } },
    data: { engagementReportSentAt: new Date() },
  });

  const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { email: true } });
  if (admins.length === 0) return pending.length;

  for (const doc of pending) {
    const sentItems = doc.lineItems.filter((item) => item.selected && item.serviceRequest);
    if (sentItems.length === 0) continue; // nothing was actually sent to pros — nothing to report on

    const rows: DocumentEngagementRow[] = sentItems.map((item) => {
      const request = item.serviceRequest!;
      const quotes = request.quotes.filter((q) => q.status !== 'WITHDRAWN');
      return {
        title: item.title,
        categoryName: item.category?.name ?? '—',
        status: request.status,
        quoteCount: quotes.length,
        quoteAmounts: quotes.map((q) => formatQuoteAmount(q.priceCents, q.priceMaxCents)),
      };
    });

    const totalQuotes = rows.reduce((sum, r) => sum + r.quoteCount, 0);
    const itemsWithNoQuotes = rows.filter((r) => r.quoteCount === 0).length;

    const property = sentItems[0].serviceRequest!.property;
    const address = [property.addressLine1, property.city, property.state, property.zip].filter(Boolean).join(', ');

    await Promise.all(
      admins.map((admin) =>
        sendDocumentEngagementReportEmail({
          to: admin.email,
          originalFilename: doc.originalFilename,
          customerName: doc.customer.name,
          address,
          totalExtracted: doc.lineItems.length,
          totalQuotes,
          itemsWithNoQuotes,
          rows,
        }),
      ),
    );
  }

  return pending.length;
}
