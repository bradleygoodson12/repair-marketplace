'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCents } from '@/lib/utils';

export function RefundButton({
  paymentIntentId,
  maxAmountCents,
}: {
  paymentIntentId: string;
  maxAmountCents: number;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState((maxAmountCents / 100).toFixed(2));
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleRefund() {
    setLoading(true);
    setError(null);

    const amountCents = Math.round(parseFloat(amount || '0') * 100);

    const res = await fetch('/api/admin/billing/refund', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentIntentId, amountCents, note: note.trim() || undefined }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);

    if (!res.ok) {
      setError(typeof data.error === 'string' ? data.error : 'Could not issue refund.');
      return;
    }
    setDone(true);
  }

  if (done) {
    return <span className="text-sm font-medium text-green-700">Refunded</span>;
  }

  if (!open) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        Refund
      </Button>
    );
  }

  return (
    <div className="flex w-full flex-col items-stretch gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 sm:w-72">
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-600">$</span>
        <Input
          type="number"
          min="0.01"
          max={(maxAmountCents / 100).toFixed(2)}
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="w-24"
        />
        <span className="text-xs text-gray-500">of {formatCents(maxAmountCents)} max</span>
      </div>
      <Input placeholder="Reason (optional, for your records)" value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <Button type="button" size="sm" disabled={loading} onClick={handleRefund}>
          {loading ? 'Refunding…' : 'Confirm refund'}
        </Button>
      </div>
    </div>
  );
}
