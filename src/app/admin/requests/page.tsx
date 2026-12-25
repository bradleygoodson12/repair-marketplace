import Link from 'next/link';

import { prisma } from '@/lib/prisma';

import { RequestsTable } from './requests-table';

const INACTIVE_STATUSES = ['CANCELLED', 'EXPIRED'] as const;

export default async function AdminRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ showAll?: string }>;
}) {
  const { showAll } = await searchParams;
  const showInactive = showAll === '1';

  const [requests, inactiveCount] = await Promise.all([
    prisma.serviceRequest.findMany({
      where: showInactive ? undefined : { status: { notIn: [...INACTIVE_STATUSES] } },
      include: { category: true, customer: true, quotes: { select: { proProfileId: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.serviceRequest.count({ where: { status: { in: [...INACTIVE_STATUSES] } } }),
  ]);

  // Fetched once for every category present on this page, rather than once
  // per request row, to avoid N+1 queries on a 100-row listing.
  const categoryIds = [...new Set(requests.map((r) => r.categoryId))];
  const prosByCategory = new Map<string, { id: string; businessName: string }[]>();
  if (categoryIds.length > 0) {
    const proCategories = await prisma.proProfileCategory.findMany({
      where: { categoryId: { in: categoryIds }, proProfile: { verified: true } },
      include: { proProfile: { select: { id: true, businessName: true } } },
    });
    for (const pc of proCategories) {
      const list = prosByCategory.get(pc.categoryId) ?? [];
      list.push(pc.proProfile);
      prosByCategory.set(pc.categoryId, list);
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-gray-900">
          {showInactive ? `All listings (${requests.length})` : `Active listings (${requests.length})`}
        </h2>
        <Link
          href={showInactive ? '/admin/requests' : '/admin/requests?showAll=1'}
          className="text-xs font-medium text-brand-600 hover:underline"
        >
          {showInactive
            ? 'Hide cancelled/expired'
            : `Show cancelled/expired (${inactiveCount.toLocaleString()})`}
        </Link>
      </div>
      {requests.length === 0 ? (
        <p className="text-sm text-gray-500">
          {showInactive ? 'No listings at all yet.' : 'No active listings right now.'}
        </p>
      ) : (
        <RequestsTable
          requests={requests.map((r) => ({
            id: r.id,
            title: r.title,
            status: r.status,
            categoryIcon: r.category.icon,
            categoryName: r.category.name,
            customerName: r.customer.name,
            customerEmail: r.customer.email,
            createdAt: r.createdAt.toISOString(),
            invitablePros: (prosByCategory.get(r.categoryId) ?? []).filter(
              (p) => !r.quotes.some((q) => q.proProfileId === p.id),
            ),
          }))}
        />
      )}
    </div>
  );
}
