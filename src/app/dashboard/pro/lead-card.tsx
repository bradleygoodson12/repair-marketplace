'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { QuoteForm } from '@/app/requests/[id]/quote-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PayQuoteFeeButton } from '@/components/pay-quote-fee-button';
import { cn } from '@/lib/utils';

import { darkBadgeClassFor, darkCard, darkOutlineButton } from './dark-theme';

interface QuickQuoteTemplate {
  id: string;
  label: string;
  priceCents: number;
  durationDays: number | null;
  message: string | null;
}

interface MyQuote {
  id: string;
  quoteFeeRequiredCents: number | null;
  quoteFeePaidAt: Date | null;
}

interface LeadCardProps {
  request: {
    id: string;
    title: string;
    status: string;
    postedAsAgent: boolean;
    payAtCloseRequested: boolean;
    category: { icon: string; name: string };
    property: { city: string; state: string; zip: string };
  };
  distance: number | null;
  myQuote?: MyQuote;
  quotePriceDollars: number;
  defaultMessage: string | null;
  defaultDurationDays: number | null;
  templates?: QuickQuoteTemplate[];
  // Set when a parent list already shows the property's address as a group
  // heading, so this card doesn't repeat it for every item at that address.
  hideLocation?: boolean;
}

// Quoting used to require leaving the dashboard for each lead's full page.
// This lets a pro quote straight from the list — same QuoteForm, no new
// endpoint — while the title/location still link out to the full request
// (photos, full description, messaging) for anyone who wants more context
// before committing to a price.
export function LeadCard({
  request,
  distance,
  myQuote,
  quotePriceDollars,
  defaultMessage,
  defaultDurationDays,
  templates,
  hideLocation,
}: LeadCardProps) {
  const router = useRouter();
  const [quoting, setQuoting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const paymentPending = !!myQuote?.quoteFeeRequiredCents && !myQuote.quoteFeePaidAt;

  async function handleDecline() {
    setDeclining(true);
    const res = await fetch(`/api/requests/${request.id}/decline`, { method: 'POST' });
    if (res.ok) {
      router.refresh();
    } else {
      setDeclining(false);
    }
  }

  return (
    <Card className={cn(darkCard, 'transition-all hover:border-brand-400/50')}>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Link href={`/requests/${request.id}`} className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2">
              <span className="text-sm text-gray-400">
                {request.category.icon} {request.category.name}
              </span>
              <Badge status={request.status} className={darkBadgeClassFor(request.status)} />
              {request.postedAsAgent && (
                <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                  Agent referral
                </span>
              )}
              {request.payAtCloseRequested && (
                <span className="rounded-full border border-brand-400/30 bg-brand-400/10 px-2 py-0.5 text-xs font-medium text-brand-300">
                  Open to pay-at-close
                </span>
              )}
              {myQuote && !paymentPending && <span className="text-xs font-medium text-brand-400">You quoted</span>}
              {paymentPending && (
                <span className="text-xs font-medium text-amber-300">Payment pending</span>
              )}
            </div>
            <p className="font-semibold text-white hover:underline">{request.title}</p>
            {!hideLocation && (
              <p className="text-sm text-gray-400">
                {request.property.city}, {request.property.state} {request.property.zip}
                {distance !== null && ` · ${distance.toFixed(1)} mi away`}
              </p>
            )}
          </Link>
          <div className="flex flex-shrink-0 items-center gap-3">
            {!myQuote && (
              <>
                <button
                  type="button"
                  disabled={declining}
                  onClick={handleDecline}
                  className="text-sm font-medium text-gray-400 hover:text-gray-300 disabled:opacity-50"
                >
                  {declining ? 'Declining…' : 'Not interested'}
                </button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className={darkOutlineButton}
                  onClick={() => setQuoting((q) => !q)}
                >
                  {quoting ? 'Cancel' : 'Quick quote'}
                </Button>
              </>
            )}
            {paymentPending && <PayQuoteFeeButton quoteId={myQuote!.id} priceDollars={quotePriceDollars} />}
          </div>
        </div>
        {quoting && !myQuote && (
          <div className="border-t border-gray-800 pt-3">
            {/* QuoteForm is shared with the (still light-mode) full request page,
                so it keeps its native light styling here, set off as its own
                panel rather than reskinned to match the dark card around it. */}
            <div className="rounded-lg border border-gray-800 bg-white p-4">
              <QuoteForm
                requestId={request.id}
                defaultMessage={defaultMessage}
                defaultDurationDays={defaultDurationDays}
                templates={templates}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
