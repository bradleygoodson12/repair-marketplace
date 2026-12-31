import { getServerSession } from 'next-auth';
import { notFound, redirect } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { resolveStaleProcessing } from '@/lib/repair-document-extraction';

import { ProcessingPoller } from './processing-poller';
import { ReviewForm } from './review-form';

export default async function InspectorReviewRepairDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  if (session.user.role !== 'INSPECTOR') redirect('/dashboard/inspector');

  const inspector = await prisma.inspectorPartner.findUnique({ where: { userId: session.user.id } });
  if (!inspector) redirect('/dashboard/inspector');

  const document = await prisma.repairDocument.findUnique({
    where: { id },
    include: { lineItems: { orderBy: { createdAt: 'asc' } }, customer: { select: { name: true } } },
  });
  // Ownership is "did this inspector create it" — the customer on this
  // document is the agent/buyer it's for, never the inspector themselves.
  if (!document || document.referredByInspectorId !== inspector.id) notFound();

  const { status, errorMessage } = await resolveStaleProcessing(document);

  if (status === 'FAILED') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardContent className="flex flex-col items-start gap-3">
            <h1 className="text-xl font-bold text-gray-900">Analysis failed</h1>
            <p className="text-gray-600">{errorMessage ?? 'Something went wrong reading that document.'}</p>
            <a href="/dashboard/inspector/upload">
              <Button variant="outline">Try again</Button>
            </a>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === 'PROCESSING') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ProcessingPoller />
        <Card>
          <CardContent className="flex items-center gap-3">
            <span
              aria-hidden
              className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-gray-950"
            />
            <p className="text-gray-600">
              Analyzing <span className="font-medium">{document.originalFilename}</span> — this updates
              automatically, usually within a minute.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (document.status === 'SUBMITTED') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardContent>
            <h1 className="mb-2 text-xl font-bold text-gray-900">Already sent</h1>
            <p className="text-gray-600">These repair requests have already been sent to professionals.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">Review extracted repairs</h1>
      <p className="mb-6 text-gray-600">
        From <span className="font-medium">{document.originalFilename}</span>, for{' '}
        <span className="font-medium">{document.customer.name}</span> — check the property address, uncheck
        anything you don&apos;t want sent, and adjust the category if needed.
      </p>
      <ReviewForm
        document={{
          id: document.id,
          fileUrl: document.fileUrl,
          originalFilename: document.originalFilename,
          supportingDocumentUrls: document.supportingDocumentUrls,
          extractedAddressLine1: document.extractedAddressLine1,
          extractedCity: document.extractedCity,
          extractedState: document.extractedState,
          extractedZip: document.extractedZip,
          lineItems: document.lineItems,
        }}
        categories={categories}
      />
    </div>
  );
}
