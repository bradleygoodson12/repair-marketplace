import { prisma } from '@/lib/prisma';

const RECENT_REQUEST_WINDOW_DAYS = 30;
// Below this, a raw count reads as thin evidence of demand rather than
// reassuring -- rather than ever show a number that could undercut
// confidence, we just leave that stat out below this line. Never inflate it;
// only decide whether to display the real one.
const MIN_REQUEST_COUNT_TO_DISPLAY = 8;

export interface ProSignupStats {
  verifiedProCount: number;
  recentRequestCount: number;
  showRequestCount: boolean;
}

// Real, live counts for the /pro/signup page -- computed at request time
// from whatever the database actually contains, never hardcoded copy, so
// there's nothing here that can go stale or need to be "kept up to date."
export async function getProSignupStats(): Promise<ProSignupStats> {
  const since = new Date(Date.now() - RECENT_REQUEST_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const [verifiedProCount, recentRequestCount] = await Promise.all([
    prisma.proProfile.count({ where: { verified: true } }),
    prisma.serviceRequest.count({ where: { createdAt: { gte: since } } }),
  ]);

  return { verifiedProCount, recentRequestCount, showRequestCount: recentRequestCount >= MIN_REQUEST_COUNT_TO_DISPLAY };
}

// A low pro count is good news to lead with for a prospective PRO (less
// competition for leads), unlike the usual cold-start problem on the demand
// side -- so this is honest at any real count, including zero.
export function proCountMessage(count: number): string {
  if (count === 0) return "Be one of Charleston's very first verified pros — no competition yet.";
  if (count === 1) return 'Only 1 verified pro is currently serving Charleston — join early with almost no competition.';
  return `Only ${count} verified pros are currently serving Charleston — plenty of room to be a homeowner's first call.`;
}

export function requestCountMessage(count: number): string {
  return `${count}+ homeowners posted a repair job here in the last 30 days.`;
}
