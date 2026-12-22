'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function NudgeInvitedButton({ eligibleCount }: { eligibleCount: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function send() {
    if (
      !confirm(
        `Send a "still interested in joining?" reminder email to ${eligibleCount} contractor(s) recommended by agents who haven't joined yet?`,
      )
    ) {
      return;
    }
    setLoading(true);
    setResult(null);
    const res = await fetch('/api/admin/nudge-invited-contractors', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setResult(typeof data.error === 'string' ? data.error : 'Could not send the reminder.');
      return;
    }
    setResult(`Sent to ${data.sent} contractor(s).`);
    router.refresh();
  }

  if (eligibleCount === 0) {
    return (
      <p className="text-sm text-gray-500">
        No agent-recommended contractors are waiting on a reminder right now.
      </p>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Button size="sm" variant="outline" disabled={loading} onClick={send}>
        {loading ? 'Sending…' : `Remind ${eligibleCount} invited contractor(s)`}
      </Button>
      {result && <p className="text-sm text-gray-600">{result}</p>}
    </div>
  );
}
