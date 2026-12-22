import { prisma } from '@/lib/prisma';
import { zipDistanceMiles } from '@/lib/zip';

// A pro needs a real sample of bad reviews before a bad ratio means
// anything -- below this, one unhappy customer could swing the percentage
// wildly. Same thresholds the old real-time "low rating" alert used.
const MIN_REVIEWS_FOR_QUALITY_CHECK = 3;
const BAD_REVIEW_MAX_RATING = 2;
const BAD_REVIEW_RATIO_THRESHOLD = 0.3;

export interface NonRespondingPro {
  proProfileId: string;
  businessName: string;
  matchedCount: number;
  quotedCount: number;
  declinedCount: number;
}

export interface LowRatingPro {
  proProfileId: string;
  businessName: string;
  badReviewCount: number;
  reviewCount: number;
}

function previousMonthRange(now: Date): { periodStart: Date; periodEnd: Date } {
  const periodEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const periodStart = new Date(Date.UTC(periodEnd.getUTCFullYear(), periodEnd.getUTCMonth() - 1, 1));
  return { periodStart, periodEnd };
}

// Idempotent: if a report for last calendar month already exists, this is a
// no-op -- safe to call from the existing daily cron (see
// api/cron/check-stale-bids) on every run, rather than needing its own
// Vercel Cron entry (the Hobby plan caps both cron frequency and cron
// count, already spent on the two existing jobs). Also callable directly
// from an admin "generate now" action, which is the same operation.
export async function generateMonthlyReportIfDue(): Promise<{ generated: boolean }> {
  const { periodStart, periodEnd } = previousMonthRange(new Date());

  const existing = await prisma.adminMonthlyReport.findUnique({ where: { periodStart } });
  if (existing) return { generated: false };

  const periodFilter = { gte: periodStart, lt: periodEnd };

  const [
    requestsPosted,
    quotesSent,
    bookingsCreated,
    jobsCompleted,
    newProSignups,
    newCustomerSignups,
    totalVerifiedProCount,
    activeSubscriberCount,
    unresolvedErrorCount,
    openUserReportCount,
    paidQuotesInPeriod,
  ] = await Promise.all([
    prisma.serviceRequest.count({ where: { createdAt: periodFilter } }),
    prisma.quote.count({ where: { createdAt: periodFilter } }),
    prisma.booking.count({ where: { createdAt: periodFilter } }),
    prisma.booking.count({ where: { completedAt: periodFilter } }),
    prisma.user.count({ where: { role: 'PRO', createdAt: periodFilter } }),
    prisma.user.count({ where: { role: 'CUSTOMER', createdAt: periodFilter } }),
    prisma.proProfile.count({ where: { verified: true } }),
    prisma.proProfile.count({ where: { billingMode: 'SUBSCRIPTION', subscriptionStatus: 'ACTIVE' } }),
    prisma.errorLog.count({ where: { resolvedAt: null } }),
    prisma.report.count({ where: { status: 'OPEN' } }),
    prisma.quote.findMany({ where: { quoteFeePaidAt: periodFilter }, select: { quoteFeeRequiredCents: true } }),
  ]);

  const quoteFeeRevenueCents = paidQuotesInPeriod.reduce((sum, q) => sum + (q.quoteFeeRequiredCents ?? 0), 0);

  // Re-derive "matched" the same way the old real-time alerts did --
  // category + verified + within the pro's service radius -- scoped to
  // requests posted in the reporting period, since that's what "did they
  // respond to this month's jobs" actually means.
  const pros = await prisma.proProfile.findMany({ where: { verified: true }, include: { categories: true } });

  const nonRespondingPros: NonRespondingPro[] = [];
  for (const pro of pros) {
    const categoryIds = pro.categories.map((c) => c.categoryId);
    if (categoryIds.length === 0) continue;

    const candidates = await prisma.serviceRequest.findMany({
      where: { categoryId: { in: categoryIds }, createdAt: periodFilter },
      include: { property: true },
    });
    const matched = candidates.filter((r) => {
      const distance = zipDistanceMiles(pro.serviceZip, r.property.zip);
      return distance === null || distance <= pro.serviceRadiusMiles;
    });
    if (matched.length === 0) continue;

    const matchedIds = matched.map((r) => r.id);
    const [quotedCount, declinedCount] = await Promise.all([
      prisma.quote.count({ where: { proProfileId: pro.id, requestId: { in: matchedIds } } }),
      prisma.proLeadDismissal.count({ where: { proProfileId: pro.id, serviceRequestId: { in: matchedIds } } }),
    ]);

    nonRespondingPros.push({ proProfileId: pro.id, businessName: pro.businessName, matchedCount: matched.length, quotedCount, declinedCount });
  }
  nonRespondingPros.sort((a, b) => a.quotedCount / a.matchedCount - b.quotedCount / b.matchedCount);

  const reviewCandidates = await prisma.proProfile.findMany({
    where: { verified: true, reviewCount: { gte: MIN_REVIEWS_FOR_QUALITY_CHECK } },
    select: { id: true, businessName: true, reviewCount: true },
  });
  const lowRatingPros: LowRatingPro[] = [];
  for (const pro of reviewCandidates) {
    const badReviewCount = await prisma.review.count({
      where: { proProfileId: pro.id, rating: { lte: BAD_REVIEW_MAX_RATING } },
    });
    if (badReviewCount / pro.reviewCount >= BAD_REVIEW_RATIO_THRESHOLD) {
      lowRatingPros.push({ proProfileId: pro.id, businessName: pro.businessName, badReviewCount, reviewCount: pro.reviewCount });
    }
  }

  await prisma.adminMonthlyReport.create({
    data: {
      periodStart,
      periodEnd,
      requestsPosted,
      quotesSent,
      bookingsCreated,
      jobsCompleted,
      newProSignups,
      newCustomerSignups,
      totalVerifiedProCount,
      activeSubscriberCount,
      quoteFeeRevenueCents,
      unresolvedErrorCount,
      openUserReportCount,
      nonRespondingPros,
      lowRatingPros,
    },
  });

  return { generated: true };
}
