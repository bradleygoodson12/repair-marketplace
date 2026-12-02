import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';

import { authOptions } from '@/lib/auth';
import { sendContractorListNudgeEmail } from '@/lib/email';
import { prisma } from '@/lib/prisma';

export const maxDuration = 60;

// Admin-triggered, idempotent batch send: emails every customer/inspector
// who hasn't already recommended a contractor and hasn't been nudged
// before, then stamps contractorNudgeSentAt so re-running this later only
// reaches newly-eligible users (e.g. people who signed up since the last
// run), never the same person twice.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== 'ADMIN') return NextResponse.json({ error: 'Admin only.' }, { status: 403 });

  const recipients = await prisma.user.findMany({
    where: {
      role: { in: ['CUSTOMER', 'INSPECTOR'] },
      suspended: false,
      emailVerified: { not: null },
      contractorNudgeSentAt: null,
      preferredContractors: { none: {} },
    },
    select: { id: true, name: true, email: true },
  });

  for (const user of recipients) {
    await sendContractorListNudgeEmail({ to: user.email, name: user.name });
  }

  if (recipients.length > 0) {
    await prisma.user.updateMany({
      where: { id: { in: recipients.map((r) => r.id) } },
      data: { contractorNudgeSentAt: new Date() },
    });
  }

  return NextResponse.json({ sent: recipients.length });
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== 'ADMIN') return NextResponse.json({ error: 'Admin only.' }, { status: 403 });

  const eligible = await prisma.user.count({
    where: {
      role: { in: ['CUSTOMER', 'INSPECTOR'] },
      suspended: false,
      emailVerified: { not: null },
      contractorNudgeSentAt: null,
      preferredContractors: { none: {} },
    },
  });

  return NextResponse.json({ eligible });
}
