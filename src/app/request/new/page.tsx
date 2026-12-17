import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { Suspense } from 'react';

import { Card, CardContent } from '@/components/ui/card';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { RequestForm } from './request-form';

export default async function NewRequestPage() {
  const session = await getServerSession(authOptions);
  // A signed-out visitor is a guest, which is allowed (see api/requests). A
  // logged-in non-customer (pro/inspector/admin) still sees the form, same
  // as before guest posting existed — the API's existing role check is what
  // turns them away, with a clear inline error, if they actually submit.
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
