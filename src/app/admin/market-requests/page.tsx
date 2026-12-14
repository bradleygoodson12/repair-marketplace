import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/utils';

import { MarketRequestActions } from './market-request-actions';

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
        <div className="flex flex-col gap-2">
          {requests.map((r) => (
            <Card key={r.id} className={r.resolved ? 'bg-gray-50' : ''}>
              <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {r.name}{' '}
                    <a
                      href={`mailto:${r.email}`}
                      className="font-normal text-gray-500 hover:text-brand-700 hover:underline"
                    >
                      ({r.email})
                    </a>
                    {r.phone && <span className="ml-1 text-xs text-gray-500">· {r.phone}</span>}
                  </p>
                  <p className="mt-1 text-sm text-gray-700">
                    Zip {r.zip}
                    {r.cityLabel ? ` · ${r.cityLabel}` : ''}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">{formatDate(r.createdAt)}</p>
                </div>
                <MarketRequestActions requestId={r.id} resolved={r.resolved} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
