'use client';

import { useMemo, useState } from 'react';

import { cn, formatDate } from '@/lib/utils';

import { MarketRequestActions } from './market-request-actions';

export interface MarketRequestRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  zip: string;
  cityLabel: string | null;
  resolved: boolean;
  createdAt: string;
}

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'RESOLVED', label: 'Resolved' },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]['key'];

export function MarketRequestsTable({ requests }: { requests: MarketRequestRow[] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter === 'OPEN' && r.resolved) return false;
      if (statusFilter === 'RESOLVED' && !r.resolved) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.zip.includes(q) ||
        (r.cityLabel ?? '').toLowerCase().includes(q)
      );
    });
  }, [requests, search, statusFilter]);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email, zip, city…"
          aria-label="Search market requests"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:max-w-xs"
        />
        <div className="flex flex-shrink-0 gap-1.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-semibold',
                statusFilter === f.key ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[680px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Location</th>
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No market requests match your search.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr
                key={r.id}
                className={cn('border-b border-gray-100 align-top last:border-0', r.resolved && 'bg-gray-50')}
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900">{r.name}</div>
                  <a href={`mailto:${r.email}`} className="text-xs text-gray-500 hover:text-brand-700 hover:underline">
                    {r.email}
                  </a>
                  {r.phone && <div className="text-xs text-gray-500">{r.phone}</div>}
                </td>
                <td className="px-4 py-3 text-gray-600">
                  Zip {r.zip}
                  {r.cityLabel ? ` · ${r.cityLabel}` : ''}
                </td>
                <td className="px-4 py-3 text-gray-600">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-medium',
                      r.resolved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700',
                    )}
                  >
                    {r.resolved ? 'Resolved' : 'Open'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <MarketRequestActions requestId={r.id} resolved={r.resolved} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
