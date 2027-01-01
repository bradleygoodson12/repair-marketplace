import { NextResponse } from 'next/server';

import { sendAppointmentReminders } from '@/lib/appointment-reminders';
import { sendDocumentEngagementReports } from '@/lib/document-engagement-report';
import { generateMonthlyReportIfDue } from '@/lib/monthly-report';
import { sendQuoteRecaps } from '@/lib/quote-recap';
import { expireStaleRequests, sendExpiryReminders } from '@/lib/request-expiry';

// Daily background tasks (see vercel.json), folded into one route rather
// than separate Vercel Cron entries since the Hobby plan caps both cron
// frequency *and* cron count (already at 2 with this one and
// check-waitlist-expiry): upcoming-appointment reminders (see
// lib/appointment-reminders), the 48h-unquoted pro reminder / 72h request
// expiry (see lib/request-expiry), quote recap emails (see
// lib/quote-recap), the once-a-month admin report (see lib/monthly-report)
// -- generateMonthlyReportIfDue is itself idempotent, so calling it on
// every daily run only actually generates a new report once each calendar
// month -- and the 24h-after-submission admin engagement check-in (see
// lib/document-engagement-report), same idempotent-per-document pattern.
// This route name is a holdover from when it also ran three real-time
// per-pro "not bidding" / "high decline rate" / "low rating" admin alerts,
// removed in favor of the monthly report covering the same ground without
// the per-event noise.
// Vercel Cron invokes scheduled routes via GET.
export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'CRON_SECRET not configured.' }, { status: 500 });
  }
  if (req.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const remindersSent = await sendAppointmentReminders();
  const expiryRemindersSent = await sendExpiryReminders();
  const expired = await expireStaleRequests();
  const quoteRecapsSent = await sendQuoteRecaps();
  const { generated: monthlyReportGenerated } = await generateMonthlyReportIfDue();
  const documentEngagementReportsSent = await sendDocumentEngagementReports();

  return NextResponse.json({
    remindersSent,
    expiryRemindersSent,
    expired,
    quoteRecapsSent,
    monthlyReportGenerated,
    documentEngagementReportsSent,
  });
}
