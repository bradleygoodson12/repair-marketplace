'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';

type AccountRole = 'CUSTOMER' | 'PRO' | 'INSPECTOR';
const ROLE_OPTIONS: AccountRole[] = ['CUSTOMER', 'PRO', 'INSPECTOR'];

export function RoleSwitch({ userId, role }: { userId: string; role: AccountRole }) {
  const router = useRouter();
  const [selected, setSelected] = useState<AccountRole>(role);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSwitch() {
    if (selected === role) return;
    const confirmed = window.confirm(
      `Switch this account to ${selected}? They'll get an email and notification to review their profile.`,
    );
    if (!confirmed) return;

    setLoading(true);
    setError(null);
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: selected }),
    });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === 'string' ? data.error : 'Could not switch account type.');
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1.5">
      <Select
        aria-label="Account role"
        value={selected}
        onChange={(e) => setSelected(e.target.value as AccountRole)}
        className="h-8 py-1 text-xs"
      >
        {ROLE_OPTIONS.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </Select>
      <Button size="sm" variant="outline" disabled={loading || selected === role} onClick={handleSwitch}>
        {loading ? '…' : 'Switch'}
      </Button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
