'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { formatDate } from '@/lib/utils';

interface PreferredContractor {
  id: string;
  contractorName: string;
  contractorEmail: string;
  contractorPhone: string | null;
  status: 'INVITED' | 'JOINED';
  invitedAt: Date | string;
  category: { name: string } | null;
}

export function PreferredContractorsCard({
  contractors,
  categories,
}: {
  contractors: PreferredContractor[];
  categories: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch('/api/preferred-contractors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contractorName: name,
        contractorEmail: email,
        contractorPhone: phone || undefined,
        categoryId: categoryId || undefined,
      }),
    });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === 'string' ? data.error : 'Could not send that invite.');
      return;
    }

    setName('');
    setEmail('');
    setPhone('');
    setCategoryId('');
    router.refresh();
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <div>
          <h2 className="font-semibold text-gray-900">Recommend a contractor</h2>
          <p className="text-sm text-gray-500">
            Already have a trade you trust? Add them here and we'll invite them to join Repair Bee as a pro.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
          <Input
            aria-label="Contractor name"
            placeholder="Contractor name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            type="email"
            aria-label="Contractor email"
            placeholder="Contractor email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            type="tel"
            aria-label="Contractor phone (optional)"
            placeholder="Phone (optional)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          {categories.length > 0 && (
            <Select aria-label="Trade (optional)" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Trade (optional)</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" disabled={loading || !name.trim() || !email.trim()}>
              {loading ? 'Sending…' : 'Send invite'}
            </Button>
          </div>
        </form>

        {error && <p className="text-sm text-red-600">{error}</p>}

        {contractors.length > 0 && (
          <div className="flex flex-col gap-2 border-t border-gray-100 pt-3">
            {contractors.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-gray-900">{c.contractorName}</p>
                  <p className="truncate text-xs text-gray-500">
                    {c.contractorEmail}
                    {c.category && <> · {c.category.name}</>} · Invited {formatDate(c.invitedAt)}
                  </p>
                </div>
                <span
                  className={`flex-shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    c.status === 'JOINED' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {c.status === 'JOINED' ? 'Joined' : 'Invited'}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
