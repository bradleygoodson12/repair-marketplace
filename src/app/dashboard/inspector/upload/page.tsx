import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';

import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

import { UploadRepairDocumentForm } from './upload-form';

export default async function InspectorUploadPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  if (session.user.role !== 'INSPECTOR') redirect('/dashboard/inspector');

  const inspector = await prisma.inspectorPartner.findUnique({ where: { userId: session.user.id } });
  if (!inspector) redirect('/dashboard/inspector');

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">Upload an inspection report</h1>
      <p className="mb-6 text-gray-600">
        Upload the report yourself and we&apos;ll pull out each repair item. The agent and/or buyer you name below —
        not you — get a Repair Bee account and every quote as pros send them.
      </p>
      <UploadRepairDocumentForm />
    </div>
  );
}
