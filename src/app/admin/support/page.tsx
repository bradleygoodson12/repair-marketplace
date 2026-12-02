import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';
import { formatDate } from '@/lib/utils';

import { SupportMessageActions } from './support-message-actions';

export default async function AdminSupportPage() {
  const messages = await prisma.supportMessage.findMany({
    include: { user: { select: { name: true, role: true } } },
    orderBy: [{ resolved: 'asc' }, { createdAt: 'desc' }],
    take: 100,
  });

  const openCount = messages.filter((m) => !m.resolved).length;

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-gray-900">
        Support messages ({openCount} open, {messages.length} total)
      </h2>
      {messages.length === 0 ? (
        <p className="text-gray-500">No support messages yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {messages.map((m) => (
            <Card key={m.id} className={m.resolved ? 'bg-gray-50' : ''}>
              <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    {m.name || 'Anonymous'}{' '}
                    <a href={`mailto:${m.email}`} className="font-normal text-gray-500 hover:text-brand-700 hover:underline">
                      ({m.email})
                    </a>
                    {m.user && <span className="ml-1 text-xs text-gray-500">— {m.user.role.toLowerCase()} account</span>}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">{m.message}</p>
                  <p className="mt-1 text-xs text-gray-500">{formatDate(m.createdAt)}</p>
                </div>
                <SupportMessageActions messageId={m.id} resolved={m.resolved} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
