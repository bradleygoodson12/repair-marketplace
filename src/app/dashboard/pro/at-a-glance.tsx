import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';
import { cn, formatDate, formatQuoteAmount } from '@/lib/utils';

import { darkCard, darkCardAccent, darkHeading, darkMuted } from './dark-theme';

interface NewLead {
  id: string;
  title: string;
  categoryName: string;
  distance: number | null;
}

interface OpenQuote {
  id: string;
  requestId: string;
  requestTitle: string;
  priceCents: number;
  priceMaxCents: number | null;
  isEstimate: boolean;
  requiresMoreInfo: boolean;
  createdAt: Date;
}

interface MessagePreview {
  id: string;
  title: string;
  url: string | null;
  read: boolean;
  createdAt: Date;
}

// The three things a pro actually comes back to check, surfaced right at
// the top of their dashboard — so a new lead, a bid still awaiting a
// decision, or a customer message never has to be hunted for further down
// the page.
export function AtAGlance({
  newLeads,
  newLeadsCount,
  openQuotes,
  openQuotesCount,
  messages,
  unreadMessageCount,
}: {
  newLeads: NewLead[];
  newLeadsCount: number;
  openQuotes: OpenQuote[];
  openQuotesCount: number;
  messages: MessagePreview[];
  unreadMessageCount: number;
}) {
  return (
    <div className="mb-8 grid gap-4 sm:grid-cols-3">
      <Card className={darkCardAccent}>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className={cn('font-bold', darkHeading)}>Jobs to bid on</h2>
            <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-500 px-2 text-sm font-bold text-gray-950">
              {newLeadsCount}
            </span>
          </div>
          {newLeadsCount === 0 ? (
            <p className={cn('text-sm', darkMuted)}>
              You're all set — we'll email you the moment a matching job comes in.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {newLeads.map((lead) => (
                <li key={lead.id}>
                  <Link href={`/requests/${lead.id}`} className="block text-sm hover:underline">
                    <span className="font-medium text-gray-100">{lead.title}</span>
                    <span className={darkMuted}>
                      {' '}
                      · {lead.categoryName}
                      {lead.distance !== null && ` · ${lead.distance.toFixed(1)} mi`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {newLeadsCount > newLeads.length && (
            <a href="#job-leads" className="text-xs font-medium text-brand-400 hover:underline">
              +{newLeadsCount - newLeads.length} more below
            </a>
          )}
        </CardContent>
      </Card>

      <Card className={darkCard}>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className={cn('font-bold', darkHeading)}>Your open bids</h2>
            <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-gray-800 px-2 text-sm font-bold text-gray-100">
              {openQuotesCount}
            </span>
          </div>
          {openQuotesCount === 0 ? (
            <p className={cn('text-sm', darkMuted)}>No bids awaiting a decision right now.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {openQuotes.map((q) => (
                <li key={q.id}>
                  <Link href={`/requests/${q.requestId}`} className="block text-sm hover:underline">
                    <span className="font-medium text-gray-100">{q.requestTitle}</span>
                    <span className={darkMuted}>
                      {' '}
                      · {q.isEstimate ? 'Est. ' : ''}
                      {formatQuoteAmount(q.priceCents, q.priceMaxCents)}
                      {q.requiresMoreInfo ? ' (more info needed)' : ''} · {formatDate(q.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {openQuotesCount > openQuotes.length && (
            <a href="#open-bids" className="text-xs font-medium text-brand-400 hover:underline">
              +{openQuotesCount - openQuotes.length} more below
            </a>
          )}
        </CardContent>
      </Card>

      <Card className={darkCard}>
        <CardContent className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className={cn('font-bold', darkHeading)}>Messages</h2>
            {unreadMessageCount > 0 && (
              <span className="flex h-7 min-w-7 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/10 px-2 text-sm font-bold text-amber-300">
                {unreadMessageCount}
              </span>
            )}
          </div>
          {messages.length === 0 ? (
            <p className={cn('text-sm', darkMuted)}>No messages yet.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {messages.map((m) => (
                <li key={m.id}>
                  <Link href={m.url ?? '/notifications'} className="block text-sm hover:underline">
                    <span className={m.read ? 'text-gray-400' : 'font-semibold text-gray-100'}>{m.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/notifications" className="text-xs font-medium text-brand-400 hover:underline">
            View all messages
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
