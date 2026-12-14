'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function MarketRequestActions({ requestId, resolved }: { requestId: string; resolved: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function toggle() {
    setLoading(true);
    await fetch(`/api/admin/market-requests/${requestId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolved: !resolved }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <Button size="sm" variant={resolved ? 'outline' : 'primary'} disabled={loading} onClick={toggle}>
      {loading ? '…' : resolved ? 'Reopen' : 'Mark resolved'}
    </Button>
  );
}
