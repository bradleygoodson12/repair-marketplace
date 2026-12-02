'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function NudgeButton({ eligibleCount }: { eligibleCount: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function send() {
    if (!confirm(`Send the "recommend a contractor" nudge email to ${eligibleCount} customer(s)/inspector(s)?`)) {
      return;
    }
    setLoading(true);
    setResult(null);
    const res = await fetch('/api/admin/nudge-preferred-contractors', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setResult(typeof data.error === 'string' ? data.error : 'Could not send the nudge.');
      return;
    }
    setResult(`Sent to ${data.sent} user(s).`);
    router.refresh();
  }

  if (eligibleCount === 0) {
    return <p className="text-sm text-gray-500">Everyone eligible has already been nudged or has recommended a contractor.</p>;
  }

  return (
    <div className="flex items-center gap-3">
      <Button size="sm" variant="outline" disabled={loading} onClick={send}>
        {loading ? 'Sending…' : `Nudge ${eligibleCount} user(s) to recommend a contractor`}
      </Button>
      {result && <p className="text-sm text-gray-600">{result}</p>}
    </div>
  );
}
