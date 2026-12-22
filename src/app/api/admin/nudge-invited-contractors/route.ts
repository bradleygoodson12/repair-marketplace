import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';

import { authOptions } from '@/lib/auth';
import { sendPreferredContractorReminderEmail } from '@/lib/email';
import { INVITED_BY_AGENT_NUDGE_WHERE } from '@/lib/preferred-contractor-nudge';
import { prisma } from '@/lib/prisma';

export const maxDuration = 60;

// Admin-triggered, idempotent batch send: reminds every contractor a real
// estate agent has recommended who's still sitting on an open invite, then
// stamps inviteeNudgeSentAt so re-running this later only reaches
// contractors newly eligible since the last run, never the same one twice.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== 'ADMIN') return NextResponse.json({ error: 'Admin only.' }, { status: 403 });

  const recipients = await prisma.preferredContractor.findMany({
    where: INVITED_BY_AGENT_NUDGE_WHERE,
    include: { submittedByUser: { select: { name: true } } },
  });

  for (const contractor of recipients) {
    await sendPreferredContractorReminderEmail({
      to: contractor.contractorEmail,
      contractorName: contractor.contractorName,
      recommenderName: contractor.submittedByUser?.name ?? 'A Repair Bee agent',
    });
  }

  if (recipients.length > 0) {
    await prisma.preferredContractor.updateMany({
      where: { id: { in: recipients.map((r) => r.id) } },
      data: { inviteeNudgeSentAt: new Date() },
    });
  }

  return NextResponse.json({ sent: recipients.length });
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== 'ADMIN') return NextResponse.json({ error: 'Admin only.' }, { status: 403 });

  const eligible = await prisma.preferredContractor.count({ where: INVITED_BY_AGENT_NUDGE_WHERE });

  return NextResponse.json({ eligible });
}
