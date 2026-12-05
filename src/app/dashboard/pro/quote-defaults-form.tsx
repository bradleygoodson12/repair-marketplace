'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import { darkCard, darkHeading, darkInput, darkMuted, darkSecondaryButton } from './dark-theme';

export function QuoteDefaultsForm({
  initialMessage,
  initialDurationDays,
}: {
  initialMessage: string | null;
  initialDurationDays: number | null;
}) {
  const [message, setMessage] = useState(initialMessage ?? '');
  const [durationDays, setDurationDays] = useState(initialDurationDays?.toString() ?? '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);

    const res = await fetch('/api/pro-profile/quote-defaults', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        defaultQuoteMessage: message.trim() || null,
        defaultDurationDays: durationDays ? parseInt(durationDays, 10) : null,
      }),
    });

    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === 'string' ? data.error : 'Could not save your defaults.');
      return;
    }

    setSaved(true);
  }

  return (
    <Card className={cn('mb-8', darkCard)}>
      <CardContent>
        <h2 className={cn('mb-1 font-semibold', darkHeading)}>Quote defaults</h2>
        <p className={cn('mb-3 text-sm', darkMuted)}>
          Pre-fills every new quote so you're not retyping the same message — nothing sends until you review and
          submit it. Price is never defaulted; you'll always enter that fresh per job.
        </p>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div>
            <label htmlFor="quote-default-message" className="mb-1 block text-sm font-medium text-gray-300">
              Default message to customers
            </label>
            <Textarea
              id="quote-default-message"
              rows={3}
              placeholder="e.g. Thanks for reaching out — I can usually get to jobs like this within a few days. Happy to answer any questions before you decide."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={darkInput}
            />
          </div>
          <div className="w-48">
            <label htmlFor="quote-default-duration" className="mb-1 block text-sm font-medium text-gray-300">
              Typical duration (days)
            </label>
            <Input
              id="quote-default-duration"
              type="number"
              min="1"
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              className={darkInput}
            />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          {saved && <p className="text-sm text-green-300">Saved.</p>}
          <Button type="submit" variant="secondary" size="sm" className={cn('w-fit', darkSecondaryButton)} disabled={loading}>
            {loading ? 'Saving…' : 'Save defaults'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
