'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { FOLLOWUP_QUOTE_PRICE_CENTS } from '@/lib/pricing';
import { parsePriceInput } from '@/lib/utils';

interface QuickQuoteTemplate {
  id: string;
  label: string;
  priceCents: number;
  durationDays: number | null;
  message: string | null;
}

export function QuoteForm({
  requestId,
  defaultMessage,
  defaultDurationDays,
  templates = [],
  showFreeQuoteBanner = false,
  showFollowUpDiscountBanner = false,
}: {
  requestId: string;
  defaultMessage?: string | null;
  defaultDurationDays?: number | null;
  templates?: QuickQuoteTemplate[];
  showFreeQuoteBanner?: boolean;
  showFollowUpDiscountBanner?: boolean;
}) {
  const router = useRouter();
  const [priceInput, setPriceInput] = useState('');
  const [requiresMoreInfo, setRequiresMoreInfo] = useState(false);
  const [message, setMessage] = useState(defaultMessage ?? '');
  const [durationDays, setDurationDays] = useState(defaultDurationDays?.toString() ?? '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function applyTemplate(templateId: string) {
    const template = templates.find((t) => t.id === templateId);
    if (!template) return;
    setPriceInput((template.priceCents / 100).toString());
    setDurationDays(template.durationDays?.toString() ?? '');
    setMessage(template.message ?? defaultMessage ?? '');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedPrice = parsePriceInput(priceInput);
    if (!parsedPrice) {
      setError('Enter a price like 200, or a range like 200-400.');
      return;
    }
    const { priceCents, priceMaxCents } = parsedPrice;

    setLoading(true);

    const res = await fetch(`/api/requests/${requestId}/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        priceCents,
        priceMaxCents,
        // A range is inherently not a firm number -- enforced again
        // server-side regardless of what's sent here.
        isEstimate: !!priceMaxCents,
        requiresMoreInfo,
        message,
        estimatedDurationDays: durationDays ? parseInt(durationDays, 10) : null,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setLoading(false);
      setError(typeof data.error === 'string' ? data.error : 'Could not submit quote.');
      return;
    }

    if (data.checkoutUrl) {
      // Quote is saved but held back until the pro pays the quote fee —
      // send them straight to Stripe Checkout to finish.
      window.location.href = data.checkoutUrl;
      return;
    }

    setLoading(false);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {showFreeQuoteBanner && (
        <p className="rounded-md border border-brand-200 bg-brand-50 p-3 text-sm font-medium text-brand-800">
          ✨ Your first quote on Repair Bee is free — no fee for this one.
        </p>
      )}
      {showFollowUpDiscountBanner && (
        <p className="rounded-md border border-brand-200 bg-brand-50 p-3 text-sm font-medium text-brand-800">
          This job came from the same uploaded report as another lead you&apos;ve quoted — this one&apos;s just $
          {(FOLLOWUP_QUOTE_PRICE_CENTS / 100).toFixed(2)} instead of the usual quote fee.
        </p>
      )}
      {templates.length > 0 && (
        <div>
          <label htmlFor="quote-template" className="mb-1 block text-sm font-medium text-gray-700">
            Use a quick-quote template
          </label>
          <Select id="quote-template" defaultValue="" onChange={(e) => e.target.value && applyTemplate(e.target.value)}>
            <option value="">Choose one to fill the form below…</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} — ${(t.priceCents / 100).toFixed(2)}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div>
        <label htmlFor="quote-price" className="mb-1 block text-sm font-medium text-gray-700">
          Your price ($) — give a range if needed, e.g. 200-400
        </label>
        <Input
          id="quote-price"
          type="text"
          inputMode="decimal"
          placeholder="e.g. 250 or 200-400"
          required
          value={priceInput}
          onChange={(e) => setPriceInput(e.target.value)}
        />
        <p className="mt-1 text-xs text-gray-500">
          A range tells the customer this isn&apos;t locked in yet — once you&apos;re on site, bill any difference
          above the booked (low end) price as a change order.
        </p>
        <label className="mt-3 flex items-start gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-gray-300"
            checked={requiresMoreInfo}
            onChange={(e) => setRequiresMoreInfo(e.target.checked)}
          />
          <span>
            More information needed before this is a firm price
            <span className="block text-xs text-gray-500">
              Flags this quote to the customer as subject to change — e.g. you&apos;ll need a site visit, better
              photos, or more details before you can commit.
            </span>
          </span>
        </label>
      </div>
      <div>
        <label htmlFor="quote-duration" className="mb-1 block text-sm font-medium text-gray-700">
          Estimated duration (days)
        </label>
        <Input
          id="quote-duration"
          type="number"
          min="1"
          value={durationDays}
          onChange={(e) => setDurationDays(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="quote-message" className="mb-1 block text-sm font-medium text-gray-700">
          Message to customer
        </label>
        <Textarea id="quote-message" required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
        {defaultMessage && (
          <p className="mt-1 text-xs text-gray-500">
            Pre-filled from your quote defaults — edit it for this job, or{' '}
            <Link href="/dashboard/pro" className="underline hover:text-gray-600">
              update your default
            </Link>
            .
          </p>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? 'Sending…' : 'Send quote'}
      </Button>
    </form>
  );
}
