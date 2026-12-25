import { prisma } from '@/lib/prisma';

import { ReportsTable } from './reports-table';

const REASON_LABELS: Record<string, string> = {
  SPAM: 'Spam',
  INAPPROPRIATE: 'Inappropriate content',
  FRAUD: 'Fraud or scam',
  INCOMPLETE_WORK: 'Incomplete or unsatisfactory work',
  OTHER: 'Other',
};

export default async function AdminReportsPage() {
  const reports = await prisma.report.findMany({
    include: { reporter: true, targetUser: true, targetRequest: true },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    take: 100,
  });

  const openCount = reports.filter((r) => r.status === 'OPEN').length;

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-gray-900">
        Reports ({openCount} open, {reports.length} total)
      </h2>
      <ReportsTable
        reports={reports.map((r) => ({
          id: r.id,
          reasonLabel: REASON_LABELS[r.reason] ?? r.reason,
          status: r.status,
          targetUserName: r.targetUser?.name ?? null,
          targetUserEmail: r.targetUser?.email ?? null,
          targetRequestId: r.targetRequest?.id ?? null,
          targetRequestTitle: r.targetRequest?.title ?? null,
          details: r.details,
          reporterName: r.reporter.name,
          reporterEmail: r.reporter.email,
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
