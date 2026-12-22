import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';

import { authOptions } from '@/lib/auth';
import { generateMonthlyReportIfDue } from '@/lib/monthly-report';

// Manual trigger for the same idempotent generation the daily cron calls —
// lets an admin get last month's report immediately rather than waiting
// for the next cron run. A no-op (generated: false) if it already exists.
export async function POST() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== 'ADMIN') return NextResponse.json({ error: 'Admin only.' }, { status: 403 });

  const result = await generateMonthlyReportIfDue();
  return NextResponse.json(result);
}
