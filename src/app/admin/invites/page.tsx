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

export default async function AdminInvitesPage() {
  const session = await getAdminSession();
  if (!session) return null; // layout.tsx already redirects; this satisfies the type narrowing below.

  const recentInvites = await prisma.publicInvite.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return (
    <div>
      <h2 className="mb-1 text-lg font-bold text-gray-900">Invite someone</h2>
      <p className="mb-4 text-sm text-gray-500">
        Same invite email anyone gets from the public{' '}
        <a href="/invite" className="text-brand-600 hover:underline">
          /invite
        </a>{' '}
        page — sent here under your name instead.
      </p>
      <Card className="mb-8">
        <CardContent>
          <AdminInviteForm inviterName={session.user.name ?? 'Repair Bee'} inviterEmail={session.user.email ?? ''} />
        </CardContent>
      </Card>

      <h3 className="mb-3 font-semibold text-gray-900">Recent invites ({recentInvites.length})</h3>
      <Card>
        <CardContent className="flex flex-col gap-2">
          {recentInvites.length === 0 ? (
            <p className="text-sm text-gray-500">No invites sent yet.</p>
          ) : (
            recentInvites.map((invite) => (
              <div key={invite.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-900">
                  {invite.inviteeName}{' '}
                  <span className="text-gray-500">
                    ({invite.inviteeEmail}) · {ROLE_LABELS[invite.role] ?? invite.role}
                    {invite.inviterName ? ` · invited by ${invite.inviterName}` : ''}
                  </span>
                </span>
                <span className="flex-shrink-0 text-gray-500">{formatDate(invite.createdAt)}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
