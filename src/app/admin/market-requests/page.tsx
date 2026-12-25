import { prisma } from '@/lib/prisma';

import { MarketRequestsTable } from './market-requests-table';

export default async function AdminMarketRequestsPage() {
  const requests = await prisma.marketRequest.findMany({
    orderBy: [{ resolved: 'asc' }, { createdAt: 'desc' }],
    take: 100,
  });

  const openCount = requests.filter((r) => !r.resolved).length;

  return (
    <div>
      <h2 className="mb-1 text-lg font-bold text-gray-900">
        Market requests ({openCount} open, {requests.length} total)
      </h2>
      <p className="mb-4 text-sm text-gray-500">
        Submitted from the &quot;Want Repair Bee in your city?&quot; form shown when a zip search lands outside the
        launch area.
      </p>
      {requests.length === 0 ? (
        <p className="text-gray-500">No market requests yet.</p>
      ) : (
        <MarketRequestsTable
          requests={requests.map((r) => ({
            id: r.id,
            name: r.name,
            email: r.email,
            phone: r.phone,
            zip: r.zip,
            cityLabel: r.cityLabel,
            resolved: r.resolved,
            createdAt: r.createdAt.toISOString(),
          }))}
        />
      )}
    </div>
  );
}
