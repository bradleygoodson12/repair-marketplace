import { getAdminSession } from '@/lib/admin';
import { prisma } from '@/lib/prisma';

import { UsersTable } from './users-table';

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

  const rows = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    suspended: u.suspended,
    createdAt: u.createdAt.toISOString(),
    hasProProfile: !!u.proProfile,
  }));

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-gray-900">Users ({users.length})</h2>
      <UsersTable users={rows} categories={categories} currentUserId={session?.user.id} />
    </div>
  );
}
