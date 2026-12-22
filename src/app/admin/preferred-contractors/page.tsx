import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';
import { INVITED_BY_AGENT_NUDGE_WHERE } from '@/lib/preferred-contractor-nudge';
import { formatDate } from '@/lib/utils';

import { NudgeButton } from './nudge-button';
import { NudgeInvitedButton } from './nudge-invited-button';

const SUBMITTER_FILTERS = [
  { value: undefined, label: 'All' },
  { value: 'agent', label: 'Agents' },
  { value: 'homeowner', label: 'Homeowners' },
  { value: 'inspector', label: 'Inspectors' },
] as const;

export default async function AdminPreferredContractorsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  const submitterFilter = from === 'agent' || from === 'homeowner' || from === 'inspector' ? from : undefined;

  // There's no separate "agent" role in this app -- postedAsAgent is a flag
  // on individual ServiceRequests, not a user attribute -- so "agent" vs.
  // "homeowner" for a CUSTOMER submitter means "has ever posted a request
  // as an agent", the only signal available.
  const where =
    submitterFilter === 'agent'
      ? { submittedByUser: { requests: { some: { postedAsAgent: true } } } }
      : submitterFilter === 'homeowner'
        ? { submittedByUserId: { not: null }, submittedByUser: { requests: { none: { postedAsAgent: true } } } }
        : submitterFilter === 'inspector'
          ? { submittedByInspectorId: { not: null } }
          : undefined;

  const [contractors, eligibleCount, eligibleInvitedContractorCount] = await Promise.all([
    prisma.preferredContractor.findMany({
      where,
      include: {
        category: { select: { name: true } },
        submittedByUser: { select: { name: true, email: true, role: true } },
        submittedByInspector: { select: { companyName: true } },
        joinedProProfile: { select: { id: true, verified: true } },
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
    prisma.preferredContractor.count({ where: INVITED_BY_AGENT_NUDGE_WHERE }),
  ]);

  const customerSubmitterIds = [
    ...new Set(contractors.map((c) => c.submittedByUserId).filter((id): id is string => id != null)),
  ];
  const agentUserIds = customerSubmitterIds.length
    ? new Set(
        (
          await prisma.serviceRequest.findMany({
            where: { customerId: { in: customerSubmitterIds }, postedAsAgent: true },
            select: { customerId: true },
            distinct: ['customerId'],
          })
        ).map((r) => r.customerId),
      )
    : new Set<string>();

  const joinedCount = contractors.filter((c) => c.status === 'JOINED').length;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-bold text-gray-900">
          Recommended contractors ({joinedCount} joined, {contractors.length} total)
        </h2>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <NudgeButton eligibleCount={eligibleCount} />
          <NudgeInvitedButton eligibleCount={eligibleInvitedContractorCount} />
        </div>
      </div>
      <div className="mb-3 flex gap-1 text-sm">
        {SUBMITTER_FILTERS.map((f) => (
          <Link
            key={f.label}
            href={f.value ? `/admin/preferred-contractors?from=${f.value}` : '/admin/preferred-contractors'}
            className={`rounded-full px-3 py-1 ${
              submitterFilter === f.value ? 'bg-brand-50 font-medium text-brand-700' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>
      {contractors.length === 0 ? (
        <p className="text-gray-500">No contractors have been recommended yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {contractors.map((c) => {
            const submitter = c.submittedByInspector?.companyName
              ? `${c.submittedByInspector.companyName} (inspector)`
              : c.submittedByUser
                ? `${c.submittedByUser.name} (${
                    c.submittedByUserId && agentUserIds.has(c.submittedByUserId) ? 'agent' : 'homeowner'
                  })`
                : 'Unknown';
            return (
              <Card key={c.id} className={c.status === 'JOINED' ? 'bg-gray-50' : ''}>
                <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {c.contractorName}{' '}
                      {c.status !== 'JOINED' ? (
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                          {c.inviteeNudgeSentAt ? `Invited · Reminded ${formatDate(c.inviteeNudgeSentAt)}` : 'Invited'}
                        </span>
                      ) : c.joinedProProfile?.verified ? (
                        <Link
                          href={`/pros/${c.joinedProProfile.id}`}
                          className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800 hover:underline"
                        >
                          Joined · Verified
                        </Link>
                      ) : c.joinedProProfile ? (
                        <Link
                          href="/admin/pros"
                          className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 hover:underline"
                        >
                          Joined · Needs verification
                        </Link>
                      ) : (
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                          Joined
                        </span>
                      )}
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
