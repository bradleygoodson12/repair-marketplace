'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function SupportMessageActions({ messageId, resolved }: { messageId: string; resolved: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function toggle() {
    setLoading(true);
    await fetch(`/api/admin/support/${messageId}`, {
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
