import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import type { Prisma, QuoteStatus, RequestStatus } from '@prisma/client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { authOptions } from '@/lib/auth';
import { cn, formatDate, formatQuoteAmount } from '@/lib/utils';
import { prisma } from '@/lib/prisma';

import { darkBadgeClassFor, darkCard, darkHeading, darkMuted } from '../dark-theme';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;
type FilterValue = (typeof FILTERS)[number]['value'];

const FILTER_TO_QUOTE_STATUS: Partial<Record<FilterValue, QuoteStatus>> = {
  pending: 'PENDING',
  accepted: 'ACCEPTED',
  declined: 'DECLINED',
};
const FILTER_TO_REQUEST_STATUS: Partial<Record<FilterValue, RequestStatus>> = {
  completed: 'COMPLETED',
  cancelled: 'CANCELLED',
};

export default async function ProJobHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  if (session.user.role !== 'PRO') redirect('/dashboard/customer');

  const proProfile = await prisma.proProfile.findUnique({ where: { userId: session.user.id } });
  if (!proProfile) redirect('/dashboard/pro');

  const { filter: filterParam } = await searchParams;
  const filter: FilterValue = FILTERS.some((f) => f.value === filterParam) ? (filterParam as FilterValue) : 'all';

  const where: Prisma.QuoteWhereInput = { proProfileId: proProfile.id };
  if (FILTER_TO_QUOTE_STATUS[filter]) where.status = FILTER_TO_QUOTE_STATUS[filter];
  if (FILTER_TO_REQUEST_STATUS[filter]) where.request = { status: FILTER_TO_REQUEST_STATUS[filter] };

  const quotes = await prisma.quote.findMany({
    where,
    include: { request: { include: { category: true, property: true, booking: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className={cn('text-2xl font-bold', darkHeading)}>Job history</h1>
        <Link href="/dashboard/pro" className="text-sm font-medium text-brand-400 hover:underline">
          Back to dashboard
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value === 'all' ? '/dashboard/pro/history' : `/dashboard/pro/history?filter=${f.value}`}
            className={cn(
              'rounded-full border px-3 py-1 text-sm',
              filter === f.value ? 'border-brand-400 bg-brand-400/10 text-brand-300' : 'border-gray-700 text-gray-400',
            )}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {quotes.length === 0 ? (
        <p className={darkMuted}>
          {filter === 'all' ? "You haven't quoted any jobs yet." : 'No jobs match this filter.'}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {quotes.map((q) => (
            <Link key={q.id} href={`/requests/${q.request.id}`}>
              <Card className={cn(darkCard, 'transition-all hover:border-brand-400/50')}>
                <CardContent className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="mb-1 flex items-center gap-2">
                      <span className="text-sm text-gray-400">
                        {q.request.category.icon} {q.request.category.name}
                      </span>
                      <Badge status={q.status} className={darkBadgeClassFor(q.status)} />
                      <Badge status={q.request.status} className={darkBadgeClassFor(q.request.status)} />
                    </div>
                    <p className="font-semibold text-white">{q.request.title}</p>
                    <p className="text-sm text-gray-400">
                      {q.request.property.city}, {q.request.property.state} · Quoted {formatDate(q.createdAt)}
                    </p>
                  </div>
                  <span className="text-sm font-medium text-gray-300">
                    {formatQuoteAmount(q.priceCents, q.priceMaxCents)}
                    {q.isEstimate && <span className="ml-1 text-xs font-normal text-gray-400">(estimate)</span>}
                    {q.requiresMoreInfo && (
                      <span className="ml-1 text-xs font-normal text-amber-300">(more info needed)</span>
                    )}
                  </span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
