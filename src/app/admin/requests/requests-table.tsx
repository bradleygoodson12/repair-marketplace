'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/utils';

import { CancelButton } from './cancel-button';
import { InviteProForm } from './invite-pro-form';

const INACTIVE_STATUSES = ['CANCELLED', 'EXPIRED'] as const;

export interface RequestRow {
  id: string;
  title: string;
  status: string;
  categoryIcon: string;
  categoryName: string;
  customerName: string;
  customerEmail: string;
  createdAt: string;
  invitablePros: { id: string; businessName: string }[];
}

export function RequestsTable({ requests }: { requests: RequestRow[] }) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.customerEmail.toLowerCase().includes(q),
    );
  }, [requests, search]);

  return (
    <div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search listings by title, category, customer…"
        aria-label="Search listings"
        className="mb-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:max-w-xs"
      />

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[840px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Listing</th>
              <th className="px-4 py-3 font-semibold">Customer</th>
              <th className="px-4 py-3 font-semibold">Posted</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No listings match your search.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr key={r.id} className="border-b border-gray-100 align-top last:border-0 hover:bg-gray-50">
                <td className="px-4 py-3">
                  <Link href={`/requests/${r.id}`} className="font-semibold text-gray-900 hover:underline">
                    {r.title}
                  </Link>
                  <div className="text-xs text-gray-500">
                    {r.categoryIcon} {r.categoryName}
                  </div>
                </td>
                <td className="px-4 py-3 text-gray-600">
                  <div>{r.customerName}</div>
                  <div className="text-xs text-gray-500">{r.customerEmail}</div>
                </td>
                <td className="px-4 py-3 text-gray-600">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3">
                  <Badge status={r.status} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {(r.status === 'OPEN' || r.status === 'QUOTED') && (
                      <InviteProForm requestId={r.id} pros={r.invitablePros} />
                    )}
                    {!INACTIVE_STATUSES.includes(r.status as (typeof INACTIVE_STATUSES)[number]) && (
                      <CancelButton requestId={r.id} />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
