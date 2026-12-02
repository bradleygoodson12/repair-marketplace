import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/utils';

import { NudgeButton } from './nudge-button';

const STATUS_LABELS: Record<string, string> = {
  INVITED: 'Invited',
  JOINED: 'Joined',
};

export default async function AdminPreferredContractorsPage() {
  const [contractors, eligibleCount] = await Promise.all([
    prisma.preferredContractor.findMany({
      include: {
        category: { select: { name: true } },
        submittedByUser: { select: { name: true, email: true, role: true } },
        submittedByInspector: { select: { companyName: true } },
      },
      orderBy: [{ status: 'asc' }, { invitedAt: 'desc' }],
      take: 200,
    }),
    prisma.user.count({
      where: {
        role: { in: ['CUSTOMER', 'INSPECTOR'] },
        suspended: false,
        emailVerified: { not: null },
        contractorNudgeSentAt: null,
        preferredContractors: { none: {} },
      },
    }),
  ]);

  const joinedCount = contractors.filter((c) => c.status === 'JOINED').length;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-gray-900">
          Recommended contractors ({joinedCount} joined, {contractors.length} total)
        </h2>
        <NudgeButton eligibleCount={eligibleCount} />
      </div>
      {contractors.length === 0 ? (
        <p className="text-gray-500">No contractors have been recommended yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {contractors.map((c) => {
            const submitter = c.submittedByInspector?.companyName
              ? `${c.submittedByInspector.companyName} (inspector)`
              : c.submittedByUser
                ? `${c.submittedByUser.name} (${c.submittedByUser.role.toLowerCase()})`
                : 'Unknown';
            return (
              <Card key={c.id} className={c.status === 'JOINED' ? 'bg-gray-50' : ''}>
                <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {c.contractorName}{' '}
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                        {STATUS_LABELS[c.status] ?? c.status}
                      </span>
                      {c.category && <span className="ml-1 text-xs text-gray-500">— {c.category.name}</span>}
                    </p>
                    <p className="mt-1 text-sm text-gray-700">
                      <a href={`mailto:${c.contractorEmail}`} className="hover:text-brand-700 hover:underline">
                        {c.contractorEmail}
                      </a>
                      {c.contractorPhone && (
                        <>
                          {' · '}
                          <a href={`tel:${c.contractorPhone}`} className="hover:text-brand-700 hover:underline">
                            {c.contractorPhone}
                          </a>
                        </>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Recommended by {submitter} · {formatDate(c.invitedAt)}
                    </p>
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
