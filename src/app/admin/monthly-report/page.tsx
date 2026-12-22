import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';
import { formatCents, formatDate } from '@/lib/utils';
import type { NonRespondingPro, LowRatingPro } from '@/lib/monthly-report';

import { GenerateReportButton } from './generate-report-button';

function monthLabel(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

const STAT_LABELS: { key: StatKey; label: string }[] = [
  { key: 'requestsPosted', label: 'Jobs posted' },
  { key: 'quotesSent', label: 'Quotes sent' },
  { key: 'bookingsCreated', label: 'Bookings created' },
  { key: 'jobsCompleted', label: 'Jobs completed' },
  { key: 'newProSignups', label: 'New pro signups' },
  { key: 'newCustomerSignups', label: 'New customer signups' },
  { key: 'totalVerifiedProCount', label: 'Verified pros (as of generation)' },
  { key: 'activeSubscriberCount', label: 'Active subscribers (as of generation)' },
  { key: 'unresolvedErrorCount', label: 'Unresolved errors (as of generation)' },
  { key: 'openUserReportCount', label: 'Open user reports (as of generation)' },
];

type StatKey =
  | 'requestsPosted'
  | 'quotesSent'
  | 'bookingsCreated'
  | 'jobsCompleted'
  | 'newProSignups'
  | 'newCustomerSignups'
  | 'totalVerifiedProCount'
  | 'activeSubscriberCount'
  | 'unresolvedErrorCount'
  | 'openUserReportCount';

export default async function AdminMonthlyReportPage() {
  const reports = await prisma.adminMonthlyReport.findMany({ orderBy: { periodStart: 'desc' } });

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-gray-900">Monthly reports</h2>
        <GenerateReportButton />
      </div>
      <p className="mb-6 text-sm text-gray-500">
        Generated automatically once a month, covering the previous calendar month. Replaces the real-time
        per-pro "not bidding" / "high decline rate" / "low rating" alerts that used to fire individually.
      </p>

      {reports.length === 0 ? (
        <p className="text-gray-500">No reports generated yet.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {reports.map((report) => {
            const nonRespondingPros = report.nonRespondingPros as unknown as NonRespondingPro[];
            const lowRatingPros = report.lowRatingPros as unknown as LowRatingPro[];

            return (
              <Card key={report.id}>
                <CardContent className="flex flex-col gap-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-base font-bold text-gray-900">{monthLabel(report.periodStart)}</h3>
                    <p className="text-xs text-gray-500">Generated {formatDate(report.generatedAt)}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
                    {STAT_LABELS.map(({ key, label }) => (
                      <div key={key}>
                        <p className="text-xl font-bold text-gray-900">{report[key]}</p>
                        <p className="text-xs text-gray-500">{label}</p>
                      </div>
                    ))}
                    <div>
                      <p className="text-xl font-bold text-gray-900">{formatCents(report.quoteFeeRevenueCents)}</p>
                      <p className="text-xs text-gray-500">Quote fee revenue</p>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-semibold text-gray-900">
                      Pros not quoting/responding ({nonRespondingPros.length})
                    </p>
                    {nonRespondingPros.length === 0 ? (
                      <p className="text-sm text-gray-500">No verified pro had any matching leads this month.</p>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {nonRespondingPros.map((pro) => {
                          const flagged = pro.quotedCount === 0 || pro.quotedCount / pro.matchedCount < 0.3;
                          return (
                            <div
                              key={pro.proProfileId}
                              className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                                flagged ? 'bg-amber-50' : 'bg-gray-50'
                              }`}
                            >
                              <span className="font-medium text-gray-900">{pro.businessName}</span>
                              <span className="text-gray-600">
                                {pro.quotedCount} quoted · {pro.declinedCount} declined · {pro.matchedCount} matched
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-semibold text-gray-900">
                      Quality concerns ({lowRatingPros.length})
                    </p>
                    {lowRatingPros.length === 0 ? (
                      <p className="text-sm text-gray-500">No verified pro has a high bad-review ratio right now.</p>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {lowRatingPros.map((pro) => (
                          <div
                            key={pro.proProfileId}
                            className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-sm"
                          >
                            <span className="font-medium text-gray-900">{pro.businessName}</span>
                            <span className="text-gray-600">
                              {pro.badReviewCount} of {pro.reviewCount} reviews at 2 stars or below
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
