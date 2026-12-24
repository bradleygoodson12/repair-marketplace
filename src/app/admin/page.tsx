import {
  BadgeCheck,
  Banknote,
  CheckCircle2,
  CircleDot,
  ClipboardCheck,
  CreditCard,
  DollarSign,
  FileText,
  Flag,
  Hourglass,
  LifeBuoy,
  Receipt,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { NotificationsList } from '@/app/notifications/notifications-list';
import { Card, CardContent } from '@/components/ui/card';
import { getAdminSession } from '@/lib/admin';
import { SUBSCRIPTION_PRICE_CENTS } from '@/lib/pricing';
import { cn, formatDate, formatCents } from '@/lib/utils';
import { prisma } from '@/lib/prisma';

const THIRTY_DAYS_AGO_MS = 30 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_AGO_MS = 7 * 24 * 60 * 60 * 1000;

type Tone = 'ok' | 'warn' | 'bad';

const TONE_CLASSES: Record<Tone, { border: string; chipBg: string; chipText: string }> = {
  ok: { border: 'border-l-green-500', chipBg: 'bg-green-50', chipText: 'text-green-600' },
  warn: { border: 'border-l-amber-500', chipBg: 'bg-amber-50', chipText: 'text-amber-600' },
  bad: { border: 'border-l-red-500', chipBg: 'bg-red-50', chipText: 'text-red-600' },
};

function AttentionTile({
  icon: Icon,
  label,
  value,
  tone,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  tone: Tone;
  href: string;
}) {
  const t = TONE_CLASSES[tone];
  return (
    <Link href={href} className="block">
      <Card className={cn('border-l-4 transition-shadow hover:shadow-md', t.border)}>
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-2xl font-bold text-gray-900">{value.toLocaleString()}</p>
            <p className="mt-0.5 truncate text-xs text-gray-500">{label}</p>
          </div>
          <span
            className={cn('flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg', t.chipBg, t.chipText)}
          >
            <Icon className="h-4 w-4" />
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}

function KpiTile({
  icon: Icon,
  label,
  value,
  chipBg,
  chipText,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  chipBg: string;
  chipText: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <span className={cn('flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg', chipBg, chipText)}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight text-gray-900">{value}</p>
          <p className="truncate text-xs text-gray-500">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function AdminOverviewPage() {
  const session = await getAdminSession();
  if (!session) redirect('/');
  const sevenDaysAgo = new Date(Date.now() - SEVEN_DAYS_AGO_MS);
  const thirtyDaysAgo = new Date(Date.now() - THIRTY_DAYS_AGO_MS);

  const [
    customerCount,
    proCount,
    activeProCount,
    activeCustomerCount30d,
    requestCount,
    openRequestCount,
    bookingCount,
    activeSubscriptions,
    payPerQuoteProCount,
    quoteFeeRevenue30d,
    quoteFeeRevenueLifetime,
    pendingVerificationCount,
    newProApplications7d,
    waitlistWaitingCount,
    openReportCount,
    openSupportCount,
    newSignupsThisWeek,
    recentUsers,
    pendingPros,
    recentRequests,
    recentAlerts,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.user.count({ where: { role: 'PRO' } }),
    prisma.proProfile.count({ where: { verified: true, user: { suspended: false } } }),
    prisma.user.count({ where: { role: 'CUSTOMER', requests: { some: { createdAt: { gte: thirtyDaysAgo } } } } }),
    prisma.serviceRequest.count(),
    prisma.serviceRequest.count({ where: { status: { in: ['OPEN', 'QUOTED'] } } }),
    prisma.booking.count(),
    prisma.proProfile.count({ where: { subscriptionStatus: 'ACTIVE' } }),
    prisma.proProfile.count({ where: { billingMode: 'PAY_PER_QUOTE' } }),
    prisma.quote.aggregate({
      where: { quoteFeePaidAt: { gte: thirtyDaysAgo } },
      _sum: { quoteFeeRequiredCents: true },
    }),
    prisma.quote.aggregate({
      where: { quoteFeePaidAt: { not: null } },
      _sum: { quoteFeeRequiredCents: true },
    }),
    prisma.proProfile.count({ where: { verified: false } }),
    prisma.proProfile.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.categoryWaitlistEntry.count({ where: { status: 'WAITING' } }),
    prisma.report.count({ where: { status: 'OPEN' } }),
    prisma.supportMessage.count({ where: { resolved: false } }),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.proProfile.findMany({
      where: { verified: false },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.serviceRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { category: true, customer: true },
    }),
    prisma.notification.findMany({
      where: { userId: session.user.id, type: { not: 'NEW_MESSAGE' } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-gray-900">Platform overview</h2>

      <div className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Alerts & notifications</h3>
          <Link href="/notifications" className="text-xs font-medium text-brand-600 hover:underline">
            View all
          </Link>
        </div>
        <NotificationsList
          notifications={recentAlerts.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() }))}
        />
      </div>

      <div className="mb-8">
        <div className="mb-3 text-sm font-semibold text-gray-900">Needs attention</div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <AttentionTile
            icon={ClipboardCheck}
            label="Pending pro verification"
            value={pendingVerificationCount}
            tone={pendingVerificationCount > 0 ? 'warn' : 'ok'}
            href="/admin/pros"
          />
          <AttentionTile
            icon={Flag}
            label="Open user reports"
            value={openReportCount}
            tone={openReportCount > 0 ? 'bad' : 'ok'}
            href="/admin/reports"
          />
          <AttentionTile
            icon={LifeBuoy}
            label="Open support messages"
            value={openSupportCount}
            tone={openSupportCount > 0 ? 'warn' : 'ok'}
            href="/admin/support"
          />
          <AttentionTile
            icon={Hourglass}
            label="Waitlist (waiting)"
            value={waitlistWaitingCount}
            tone={waitlistWaitingCount > 0 ? 'warn' : 'ok'}
            href="/admin/categories"
          />
        </div>
      </div>

      <div className="mb-8">
        <div className="mb-3 text-sm font-semibold text-gray-900">People</div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiTile
            icon={Users}
            label="Customers"
            value={customerCount.toLocaleString()}
            chipBg="bg-blue-50"
            chipText="text-blue-600"
          />
          <KpiTile
            icon={UserCheck}
            label="Active customers (30d)"
            value={activeCustomerCount30d.toLocaleString()}
            chipBg="bg-blue-50"
            chipText="text-blue-600"
          />
          <KpiTile
            icon={UserPlus}
            label="New signups (7d)"
            value={newSignupsThisWeek.toLocaleString()}
            chipBg="bg-blue-50"
            chipText="text-blue-600"
          />
        </div>
      </div>

      <div className="mb-8">
        <div className="mb-3 text-sm font-semibold text-gray-900">Pro network</div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiTile
            icon={Wrench}
            label="Pros"
            value={proCount.toLocaleString()}
            chipBg="bg-green-50"
            chipText="text-green-600"
          />
          <KpiTile
            icon={BadgeCheck}
            label="Active pros"
            value={activeProCount.toLocaleString()}
            chipBg="bg-green-50"
            chipText="text-green-600"
          />
          <KpiTile
            icon={TrendingUp}
            label="New applications (7d)"
            value={newProApplications7d.toLocaleString()}
            chipBg="bg-green-50"
            chipText="text-green-600"
          />
          <KpiTile
            icon={Receipt}
            label="Pay-per-quote pros"
            value={payPerQuoteProCount.toLocaleString()}
            chipBg="bg-green-50"
            chipText="text-green-600"
          />
        </div>
      </div>

      <div className="mb-8">
        <div className="mb-3 text-sm font-semibold text-gray-900">Marketplace activity</div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiTile
            icon={FileText}
            label="Total job requests"
            value={requestCount.toLocaleString()}
            chipBg="bg-purple-50"
            chipText="text-purple-600"
          />
          <KpiTile
            icon={CircleDot}
            label="Open requests"
            value={openRequestCount.toLocaleString()}
            chipBg="bg-purple-50"
            chipText="text-purple-600"
          />
          <KpiTile
            icon={CheckCircle2}
            label="Bookings"
            value={bookingCount.toLocaleString()}
            chipBg="bg-purple-50"
            chipText="text-purple-600"
          />
        </div>
      </div>

      <div className="mb-8">
        <div className="mb-3 text-sm font-semibold text-gray-900">Revenue</div>
        <p className="mb-3 text-xs text-gray-500">
          Pros pay Repair Bee either a monthly subscription or a flat fee per quote they send. Customers pay pros
          directly outside the app, so booking totals aren&apos;t platform revenue.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <KpiTile
            icon={CreditCard}
            label="Active subscriptions"
            value={activeSubscriptions.toLocaleString()}
            chipBg="bg-amber-50"
            chipText="text-amber-600"
          />
          <KpiTile
            icon={Banknote}
            label="Subscription revenue (est/mo)"
            value={formatCents(activeSubscriptions * SUBSCRIPTION_PRICE_CENTS)}
            chipBg="bg-amber-50"
            chipText="text-amber-600"
          />
          <KpiTile
            icon={DollarSign}
            label="Quote fee revenue (30d)"
            value={formatCents(quoteFeeRevenue30d._sum.quoteFeeRequiredCents ?? 0)}
            chipBg="bg-amber-50"
            chipText="text-amber-600"
          />
          <KpiTile
            icon={DollarSign}
            label="Quote fee revenue (lifetime)"
            value={formatCents(quoteFeeRevenueLifetime._sum.quoteFeeRequiredCents ?? 0)}
            chipBg="bg-amber-50"
            chipText="text-amber-600"
          />
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <h3 className="mb-3 font-semibold text-gray-900">Recent signups</h3>
          <Card>
            <CardContent className="flex flex-col gap-3">
              {recentUsers.length === 0 ? (
                <p className="text-sm text-gray-500">No signups yet.</p>
              ) : (
                recentUsers.map((u) => (
                  <div key={u.id} className="flex items-center justify-between text-sm">
                    <span className="text-gray-900">
                      {u.name} <span className="text-gray-500">({u.role.toLowerCase()})</span>
                    </span>
                    <span className="text-gray-500">{formatDate(u.createdAt)}</span>
                  </div>
                ))
              )}
              <Link href="/admin/users" className="text-xs font-medium text-brand-600 hover:underline">
                View all users
              </Link>
            </CardContent>
          </Card>
        </div>

        <div>
          <h3 className="mb-3 font-semibold text-gray-900">Pros awaiting verification</h3>
          <Card>
            <CardContent className="flex flex-col gap-3">
              {pendingPros.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing waiting on review.</p>
              ) : (
                pendingPros.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-sm">
                    <span className="truncate text-gray-900">{p.businessName}</span>
                    <span className="flex-shrink-0 text-gray-500">{formatDate(p.createdAt)}</span>
                  </div>
                ))
              )}
              <Link href="/admin/pros" className="text-xs font-medium text-brand-600 hover:underline">
                Review pros
              </Link>
            </CardContent>
          </Card>
        </div>

        <div>
          <h3 className="mb-3 font-semibold text-gray-900">Recent job posts</h3>
          <Card>
            <CardContent className="flex flex-col gap-3">
              {recentRequests.length === 0 ? (
                <p className="text-sm text-gray-500">No job posts yet.</p>
              ) : (
                recentRequests.map((r) => (
                  <Link
                    key={r.id}
                    href={`/requests/${r.id}`}
                    className="flex items-center justify-between text-sm hover:text-brand-700"
                  >
                    <span className="truncate text-gray-900">
                      {r.category.icon} {r.title}
                    </span>
                    <span className="flex-shrink-0 text-gray-500">{formatDate(r.createdAt)}</span>
                  </Link>
                ))
              )}
              <Link href="/admin/requests" className="text-xs font-medium text-brand-600 hover:underline">
                View all listings
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
