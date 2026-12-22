'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

export function GenerateReportButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setResult(null);
    const res = await fetch('/api/admin/generate-monthly-report', { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setResult(typeof data.error === 'string' ? data.error : 'Could not generate the report.');
      return;
    }
    setResult(data.generated ? 'Report generated.' : "Last month's report already exists.");
    router.refresh();
  }

  return (
    <div className="flex items-center gap-3">
      <Button size="sm" variant="outline" disabled={loading} onClick={generate}>
        {loading ? 'Generating…' : "Generate last month's report now"}
      </Button>
      {result && <p className="text-sm text-gray-600">{result}</p>}
    </div>
  );
}
