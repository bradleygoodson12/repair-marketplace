import type { Prisma } from '@prisma/client';

// Shared between the admin page (eligible count shown next to the button)
// and the nudge API route (who actually gets emailed), so the two can't
// drift apart. See api/admin/nudge-invited-contractors for why this is the
// only signal available for "recommended by an agent."
export const INVITED_BY_AGENT_NUDGE_WHERE: Prisma.PreferredContractorWhereInput = {
  status: 'INVITED',
  inviteeNudgeSentAt: null,
  submittedByUserId: { not: null },
  submittedByUser: { requests: { some: { postedAsAgent: true } } },
};
