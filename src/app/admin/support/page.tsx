import { prisma } from '@/lib/prisma';

import { SupportTable } from './support-table';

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
      <SupportTable
        messages={messages.map((m) => ({
          id: m.id,
          name: m.name,
          email: m.email,
          message: m.message,
          resolved: m.resolved,
          accountRole: m.user?.role ?? null,
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
