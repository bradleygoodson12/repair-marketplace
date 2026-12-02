'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface CategoryOption {
  id: string;
  name: string;
}

export function CreateProProfileForm({
  userId,
  defaultBusinessName,
  categories,
}: {
  userId: string;
  defaultBusinessName: string;
  categories: CategoryOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [businessName, setBusinessName] = useState(defaultBusinessName);
  const [serviceZip, setServiceZip] = useState('');
  const [serviceRadiusMiles, setServiceRadiusMiles] = useState('15');
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleCategory(id: string) {
    setCategoryIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch(`/api/admin/users/${userId}/pro-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName,
        serviceZip,
        serviceRadiusMiles: parseInt(serviceRadiusMiles, 10),
        categoryIds,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);

    if (!res.ok) {
      setError(typeof data.error === 'string' ? data.error : 'Could not create pro profile.');
      return;
    }
    router.refresh();
  }

  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Set up pro profile
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 flex w-full flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3"
    >
      <p className="text-sm font-semibold text-gray-900">Set up pro profile</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`create-pro-business-name-${userId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Business name
          </label>
          <Input
            id={`create-pro-business-name-${userId}`}
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`create-pro-service-zip-${userId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Service zip
          </label>
          <Input
            id={`create-pro-service-zip-${userId}`}
            required
            value={serviceZip}
            onChange={(e) => setServiceZip(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={`create-pro-service-radius-${userId}`} className="mb-1 block text-xs font-medium text-gray-700">
            Service radius (miles)
          </label>
          <Input
            id={`create-pro-service-radius-${userId}`}
            type="number"
            min="1"
            required
            value={serviceRadiusMiles}
            onChange={(e) => setServiceRadiusMiles(e.target.value)}
          />
        </div>
      </div>
      <div>
        <span className="mb-1 block text-xs font-medium text-gray-700">Categories</span>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const selected = categoryIds.includes(c.id);
            return (
              <button
                type="button"
                key={c.id}
                onClick={() => toggleCategory(c.id)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  selected ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-300 text-gray-600'
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={loading || categoryIds.length === 0 || !serviceZip.trim()}>
          {loading ? 'Creating…' : 'Create profile'}
        </Button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-gray-500 hover:text-gray-600"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
