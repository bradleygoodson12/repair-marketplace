import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';

import { AccountProfileForm } from '@/components/account-profile-form';
import { PreferredContractorsCard } from '@/components/preferred-contractors-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

import { PropertyGroup } from './property-group';

export default async function CustomerDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  if (session.user.role === 'ADMIN') redirect('/admin');
  if (session.user.role === 'PRO') redirect('/dashboard/pro');
  if (session.user.role === 'INSPECTOR') redirect('/dashboard/inspector');
  if (session.user.role !== 'CUSTOMER') redirect('/login');

  const [user, requests, unreadNotifications, preferredContractors, categories] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: session.user.id } }),
    prisma.serviceRequest.findMany({
      where: { customerId: session.user.id },
      include: { category: true, quotes: true, property: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.notification.count({ where: { userId: session.user.id, read: false } }),
    prisma.preferredContractor.findMany({
      where: { submittedByUserId: session.user.id },
      include: { category: true },
      orderBy: { invitedAt: 'desc' },
    }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
  ]);

  // One card per property/job address rather than one per individual repair
  // item — a document upload can create many ServiceRequests (one per line
  // item) for the same address, which used to flood this list. Order of
  // first appearance follows `requests`, already sorted newest-first.
  const propertyOrder: string[] = [];
  const byProperty = new Map<string, { address: string; requests: typeof requests }>();
  for (const r of requests) {
    if (!byProperty.has(r.propertyId)) {
      propertyOrder.push(r.propertyId);
      const addressParts = [r.property.addressLine1, r.property.city, r.property.state, r.property.zip].filter(Boolean);
      byProperty.set(r.propertyId, { address: addressParts.join(', '), requests: [] });
    }
    byProperty.get(r.propertyId)!.requests.push(r);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Your requests</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/notifications" className="mr-2 text-sm font-medium text-brand-600 hover:underline">
            Notifications
            {unreadNotifications > 0 && (
              <span className="ml-1.5 rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-bold text-gray-950">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </Link>
          <Link href="/request/upload">
            <Button variant="outline">Upload a repair list</Button>
          </Link>
          <Link href="/request/new">
            <Button>Post a new job</Button>
          </Link>
        </div>
      </div>

      <div className="mb-4">
        <AccountProfileForm email={user.email} initialImage={user.image} initialPhone={user.phone} />
      </div>

      <div className="mb-6">
        <PreferredContractorsCard contractors={preferredContractors} categories={categories} />
      </div>

      {requests.length === 0 ? (
        <Card className="mb-6">
          <CardContent>
            <h2 className="mb-2 font-bold text-gray-900">Getting started</h2>
            <ul className="flex flex-col gap-2 text-sm text-gray-600">
              <li>
                <strong className="text-gray-900">Post a repair need</strong> — describe the job and we'll match you
                with local pros who quote it directly.
              </li>
              <li>
                <strong className="text-gray-900">Or upload a repair list</strong> — got an inspection report
                already? Upload it and we'll pull out every repair item automatically.
              </li>
              <li>
                <strong className="text-gray-900">Working on behalf of a client?</strong> Check &quot;post as
                agent&quot; when posting a request and add their email — they&apos;ll get a copy of every quote
                automatically, no account needed on their end.
              </li>
              <li>
                <strong className="text-gray-900">Already have contractors you trust?</strong> Recommend them above
                and we&apos;ll invite them to join as a pro.
              </li>
            </ul>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {propertyOrder.map((propertyId) => {
            const group = byProperty.get(propertyId)!;
            return (
              <PropertyGroup
                key={propertyId}
                address={group.address}
                requests={group.requests.map((r) => ({
                  id: r.id,
                  title: r.title,
                  status: r.status,
                  postedAsAgent: r.postedAsAgent,
                  clientName: r.clientName,
                  quoteCount: r.quotes.length,
                  category: { icon: r.category.icon, name: r.category.name },
                }))}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
