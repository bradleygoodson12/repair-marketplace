import type { RequestStatus } from '@prisma/client';
import QRCode from 'qrcode';

import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';

import { CreateInspectorForm } from './create-inspector-form';
import { InspectorsTable } from './inspectors-table';

const CONVERTED_STATUSES: RequestStatus[] = ['BOOKED', 'IN_PROGRESS', 'COMPLETED'];

// Hardcoded rather than NEXTAUTH_URL/siteUrl() — this becomes a QR code an
// inspector prints and hands to real clients, so it needs to resolve to the
// actual public domain regardless of what internal auth callbacks are
// configured against.
const PUBLIC_SITE_URL = 'https://www.repairbee.io';

export default async function AdminInspectorsPage() {
  const inspectors = await prisma.inspectorPartner.findMany({
    include: { user: { select: { email: true } } },
    orderBy: { createdAt: 'desc' },
  });

  const stats = await Promise.all(
    inspectors.map(async (inspector) => {
      const [referred, converted] = await Promise.all([
        prisma.serviceRequest.count({ where: { referredByInspectorId: inspector.id } }),
        prisma.serviceRequest.count({
          where: { referredByInspectorId: inspector.id, status: { in: CONVERTED_STATUSES } },
        }),
      ]);
      return { id: inspector.id, referred, converted };
    }),
  );
  const statsById = new Map(stats.map((s) => [s.id, s]));

  const qrCodes = await Promise.all(
    inspectors.map(async (inspector) => {
      const url = `${PUBLIC_SITE_URL}/inspectors/${inspector.slug}`;
      const dataUrl = await QRCode.toDataURL(url, { width: 180, margin: 1 });
      return { id: inspector.id, dataUrl };
    }),
  );
  const qrByInspectorId = new Map(qrCodes.map((q) => [q.id, q.dataUrl]));

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-gray-900">Inspector partners ({inspectors.length})</h2>
      <Card className="mb-6">
        <CardContent>
          <CreateInspectorForm />
          <p className="mt-3 text-xs text-gray-500">
            Reminder: before creating a partner profile, confirm with the inspection company that they&apos;ll only
            share client information through Repair Bee with that client&apos;s explicit consent (see Terms of
            Service, &quot;Inspector accounts and client information&quot;).
          </p>
        </CardContent>
      </Card>
      <InspectorsTable
        inspectors={inspectors.map((inspector) => {
          const s = statsById.get(inspector.id);
          return {
            id: inspector.id,
            slug: inspector.slug,
            companyName: inspector.companyName,
            active: inspector.active,
            isSelfServe: !!inspector.user,
            contactName: inspector.contactName,
            contactEmail: inspector.contactEmail,
            contactPhone: inspector.contactPhone,
            referred: s?.referred ?? 0,
            converted: s?.converted ?? 0,
            qrDataUrl: qrByInspectorId.get(inspector.id) ?? '',
          };
        })}
      />
    </div>
  );
}
