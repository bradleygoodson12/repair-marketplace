'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

import { darkCard, darkHeading, darkMuted, darkOutlineButton } from './dark-theme';

interface Props {
  billingMode: 'PAY_PER_QUOTE' | 'SUBSCRIPTION';
  status: 'NONE' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';
  currentPeriodEnd: string | null;
  subscriptionPriceDollars: number;
  quotePriceDollars: number;
  firstQuoteFreeAvailable: boolean;
}

export function SubscriptionCard({
  billingMode,
  status,
  currentPeriodEnd,
  subscriptionPriceDollars,
  quotePriceDollars,
  firstQuoteFreeAvailable,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout() {
    setLoading(true);
    setError(null);
    const res = await fetch('/api/pro/subscription/checkout', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      setError(typeof data.error === 'string' ? data.error : 'Could not start checkout.');
      setLoading(false);
      return;
    }
    window.location.href = data.url;
  }

  async function openPortal() {
    setLoading(true);
    setError(null);
    const res = await fetch('/api/pro/subscription/portal', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      setError(typeof data.error === 'string' ? data.error : 'Could not open billing portal.');
      setLoading(false);
      return;
    }
    window.location.href = data.url;
  }

  async function switchToPayPerQuote() {
    setLoading(true);
    setError(null);
    const res = await fetch('/api/pro-profile/billing-mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ billingMode: 'PAY_PER_QUOTE' }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(typeof data.error === 'string' ? data.error : 'Could not switch billing mode.');
      return;
    }
    router.refresh();
  }

  const isActive = status === 'ACTIVE';
  const needsAttention = status === 'NONE' || status === 'CANCELED' || status === 'PAST_DUE';

  if (billingMode === 'PAY_PER_QUOTE') {
    return (
      <Card className={cn('mb-8', darkCard)}>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className={cn('font-bold', darkHeading)}>Pay per quote</h2>
            <p className={cn('text-sm', darkMuted)}>
              All leads in your area are free to view —{' '}
              {firstQuoteFreeAvailable ? (
                <>
                  your <strong>first quote is free</strong>, then ${quotePriceDollars} per quote after that.
                </>
              ) : (
                <>pay ${quotePriceDollars} only when you send a quote.</>
              )}{' '}
              Prefer unlimited quoting? Our ${subscriptionPriceDollars}/mo subscription is an early-bird introductory
              rate — it won't stay this low forever, so most pros do fine sticking with pay-per-quote.
            </p>
            {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
          </div>
          <Button onClick={startCheckout} disabled={loading} variant="outline" className={cn('flex-shrink-0', darkOutlineButton)}>
            {loading ? 'Redirecting…' : `Switch to subscription — $${subscriptionPriceDollars}/mo`}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('mb-8', darkCard, needsAttention && 'border-amber-400/30 bg-amber-400/5')}>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className={cn('font-bold', darkHeading)}>{isActive ? 'Subscription active' : 'Subscription required'}</h2>
          <p className={cn('text-sm', darkMuted)}>
            {isActive
              ? `You can quote every job lead with no per-quote fee${currentPeriodEnd ? ` · renews ${currentPeriodEnd}` : ''}.`
              : status === 'PAST_DUE'
                ? 'Your subscription payment failed — update billing to keep quoting for free.'
                : `Subscribe for $${subscriptionPriceDollars}/month (early-bird intro rate) for unlimited quotes, or pay $${quotePriceDollars} per quote instead — most pros just pay per quote.`}
          </p>
          {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
          {isActive && (
            <p className={cn('mt-1 text-xs', darkMuted)}>
              Prefer to pay per quote instead? Cancel your subscription from billing first.
            </p>
          )}
        </div>
        <div className="flex flex-shrink-0 flex-col items-start gap-2 sm:items-end">
          {isActive || status === 'PAST_DUE' ? (
            <Button variant="outline" className={darkOutlineButton} onClick={openPortal} disabled={loading}>
              {loading ? 'Loading…' : 'Manage billing'}
            </Button>
          ) : (
            <>
              <Button onClick={startCheckout} disabled={loading}>
                {loading ? 'Redirecting…' : `Subscribe — $${subscriptionPriceDollars}/mo`}
              </Button>
              <button
                type="button"
                onClick={switchToPayPerQuote}
                disabled={loading}
                className="text-xs text-gray-400 hover:text-gray-300 hover:underline"
              >
                Or switch to pay-per-quote
              </button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
