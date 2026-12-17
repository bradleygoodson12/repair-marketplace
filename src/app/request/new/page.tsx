import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { Card, CardContent } from '@/components/ui/card';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { RequestForm } from './request-form';

export default async function NewRequestPage() {
  const session = await getServerSession(authOptions);
  // Logged-in pros/inspectors/admins don't post jobs; a signed-out visitor
  // is a guest, which is allowed (see api/requests) — only an account of
  // the wrong role is turned away.
  if (session?.user && session.user.role !== 'CUSTOMER') redirect('/');

  const [categories, savedProperties, user] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
    session?.user
      ? prisma.property.findMany({
          where: { ownerId: session.user.id },
          orderBy: { createdAt: 'desc' },
          distinct: ['addressLine1', 'city', 'state', 'zip'],
          take: 5,
        })
      : Promise.resolve([]),
    session?.user ? prisma.user.findUnique({ where: { id: session.user.id }, select: { phone: true } }) : null,
  ]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Post a repair job</h1>
        <Link href="/request/upload" className="text-sm font-medium text-brand-600 hover:underline">
          Have a repair list document instead?
        </Link>
      </div>
      {!session?.user && (
        <p className="mb-4 text-sm text-gray-600">
          No account needed — fill this out as a guest and we&apos;ll email you a link to track quotes as pros send
          them. Already have an account?{' '}
          <Link href="/login?redirect=/request/new" className="font-medium text-brand-600 hover:underline">
            Log in
          </Link>{' '}
          instead.
        </p>
      )}
      <Card>
        <CardContent>
          <Suspense>
            <RequestForm
              categories={categories}
              savedProperties={savedProperties}
              initialPhone={user?.phone ?? null}
              isGuest={!session?.user}
            />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
