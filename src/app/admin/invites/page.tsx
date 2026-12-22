import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';
import { getAdminSession } from '@/lib/admin';
import { formatDate } from '@/lib/utils';
import { prisma } from '@/lib/prisma';

import { AdminInviteForm } from './invite-form';

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: 'Homeowner / real estate pro',
  PRO: 'Contractor / repair pro',
  INSPECTOR: 'Home inspector',
};

const ROLE_FILTERS = [
  { value: undefined, label: 'All' },
  { value: 'PRO', label: 'Contractors' },
  { value: 'CUSTOMER', label: 'Homeowners / agents' },
  { value: 'INSPECTOR', label: 'Inspectors' },
] as const;

export default async function AdminInvitesPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const session = await getAdminSession();
  if (!session) return null; // layout.tsx already redirects; this satisfies the type narrowing below.

  const { role } = await searchParams;
  const roleFilter = role === 'PRO' || role === 'CUSTOMER' || role === 'INSPECTOR' ? role : undefined;

  const recentInvites = await prisma.publicInvite.findMany({
    where: roleFilter ? { role: roleFilter } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  // Whether each invitee has since created an account, matched by email --
  // the invite itself isn't tied to any account on either side (the inviter
  // is a free-text name/email, not a login), so email is the only link we
  // have. A match here means that email joined *at some point*, whatever
  // role they actually signed up as, which is a more useful signal than
  // strictly requiring it match the invited role.
  const inviteeEmails = [...new Set(recentInvites.map((i) => i.inviteeEmail))];
  const joinedUsers = inviteeEmails.length
    ? await prisma.user.findMany({
        where: { email: { in: inviteeEmails } },
        select: { email: true, proProfile: { select: { id: true, verified: true } } },
      })
    : [];
  const joinedByEmail = new Map(joinedUsers.map((u) => [u.email, u]));

  return (
    <div>
      <h2 className="mb-1 text-lg font-bold text-gray-900">Invite someone</h2>
      <p className="mb-4 text-sm text-gray-500">
        Same invite email anyone gets from the public{' '}
        <a href="/invite" className="text-brand-700 underline">
          /invite
        </a>{' '}
        page — sent here under your name instead.
      </p>
      <Card className="mb-8">
        <CardContent>
          <AdminInviteForm inviterName={session.user.name ?? 'Repair Bee'} inviterEmail={session.user.email ?? ''} />
        </CardContent>
      </Card>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-gray-900">Recent invites ({recentInvites.length})</h3>
        <div className="flex gap-1 text-sm">
          {ROLE_FILTERS.map((f) => (
            <Link
              key={f.label}
              href={f.value ? `/admin/invites?role=${f.value}` : '/admin/invites'}
              className={`rounded-full px-3 py-1 ${
                roleFilter === f.value ? 'bg-brand-50 font-medium text-brand-700' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>
      <Card>
        <CardContent className="flex flex-col gap-3">
          {recentInvites.length === 0 ? (
            <p className="text-sm text-gray-500">No invites sent yet.</p>
          ) : (
            recentInvites.map((invite) => {
              const joined = joinedByEmail.get(invite.inviteeEmail);
              return (
                <div
                  key={invite.id}
                  className="flex flex-col gap-1 border-b border-gray-100 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="text-sm text-gray-900">
                    {invite.inviteeName}{' '}
                    <span className="text-gray-500">
                      ({invite.inviteeEmail}) · {ROLE_LABELS[invite.role] ?? invite.role}
                      {invite.inviterName ? ` · invited by ${invite.inviterName}` : ''}
                    </span>
                  </span>
                  <div className="flex flex-shrink-0 items-center gap-2 text-xs">
                    {!joined ? (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-600">
                        Not joined yet
                      </span>
                    ) : joined.proProfile ? (
                      joined.proProfile.verified ? (
                        <Link
                          href={`/pros/${joined.proProfile.id}`}
                          className="rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-800 hover:underline"
                        >
                          Joined · Verified
                        </Link>
                      ) : (
                        <Link
                          href="/admin/pros"
                          className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800 hover:underline"
                        >
                          Joined · Needs verification
                        </Link>
                      )
                    ) : (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-600">Joined</span>
                    )}
                    <span className="text-gray-500">{formatDate(invite.createdAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
