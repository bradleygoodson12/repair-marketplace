import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/utils';
import { getAdminSession } from '@/lib/admin';
import { prisma } from '@/lib/prisma';

import { CreateProProfileForm } from './create-pro-profile-form';
import { DeleteUserButton } from './delete-user-button';
import { RoleSwitch } from './role-switch';
import { SuspendButton } from './suspend-button';

export default async function AdminUsersPage() {
  const session = await getAdminSession();
  const [users, categories] = await Promise.all([
    prisma.user.findMany({
      // Pros with a profile already have their own page (Pros) — keep this
      // list to customers, inspectors, admins, and any PRO-role account
      // still mid-transition (role switched but no profile created yet),
      // which has nowhere else to show up.
      where: { NOT: { role: 'PRO', proProfile: { isNot: null } } },
      orderBy: { createdAt: 'desc' },
      include: { proProfile: { select: { id: true } } },
    }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
  ]);

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-gray-900">Users ({users.length})</h2>
      <div className="flex flex-col gap-2">
        {users.map((u) => (
          <Card key={u.id}>
            <CardContent>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-semibold text-gray-900">{u.name}</span>
                    <Badge status={u.role} />
                    {u.suspended && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                        Suspended
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500">
                    <a href={`mailto:${u.email}`} className="hover:text-brand-700 hover:underline">
                      {u.email}
                    </a>
                    {u.phone && (
                      <>
                        {' · '}
                        <a href={`tel:${u.phone}`} className="hover:text-brand-700 hover:underline">
                          {u.phone}
                        </a>
                      </>
                    )}
                    {' · joined '}
                    {formatDate(u.createdAt)}
                  </p>
                </div>
                {u.id !== session?.user.id && (
                  <div className="flex flex-shrink-0 items-center gap-3">
                    {u.role !== 'ADMIN' && (
                      <RoleSwitch userId={u.id} role={u.role as 'CUSTOMER' | 'PRO' | 'INSPECTOR'} />
                    )}
                    <SuspendButton userId={u.id} suspended={u.suspended} />
                    <DeleteUserButton userId={u.id} name={u.name} />
                  </div>
                )}
              </div>
              {u.role === 'PRO' && !u.proProfile && (
                <CreateProProfileForm userId={u.id} defaultBusinessName={u.name} categories={categories} />
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
