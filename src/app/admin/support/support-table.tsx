'use client';

import { useMemo, useState } from 'react';

import { cn, formatDate } from '@/lib/utils';

import { SupportMessageActions } from './support-message-actions';

export interface SupportMessageRow {
  id: string;
  name: string | null;
  email: string;
  message: string;
  resolved: boolean;
  accountRole: string | null;
  createdAt: string;
}

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'RESOLVED', label: 'Resolved' },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]['key'];

export function SupportTable({ messages }: { messages: SupportMessageRow[] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter === 'OPEN' && m.resolved) return false;
      if (statusFilter === 'RESOLVED' && !m.resolved) return false;
      if (!q) return true;
      return (
        (m.name ?? '').toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      );
    });
  }, [messages, search, statusFilter]);

  if (messages.length === 0) {
    return <p className="text-gray-500">No support messages yet.</p>;
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search support messages by name, email, message…"
          aria-label="Search support messages"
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
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">From</th>
              <th className="px-4 py-3 font-semibold">Message</th>
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No messages match your search.
                </td>
              </tr>
            )}
            {filtered.map((m) => (
              <tr
                key={m.id}
                className={cn('border-b border-gray-100 align-top last:border-0', m.resolved && 'bg-gray-50')}
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900">{m.name || 'Anonymous'}</div>
                  <a href={`mailto:${m.email}`} className="text-xs text-gray-500 hover:text-brand-700 hover:underline">
                    {m.email}
                  </a>
                  {m.accountRole && (
                    <div className="text-xs text-gray-500">{m.accountRole.toLowerCase()} account</div>
                  )}
                </td>
                <td className="max-w-md whitespace-pre-wrap px-4 py-3 text-gray-700">{m.message}</td>
                <td className="px-4 py-3 text-gray-600">{formatDate(m.createdAt)}</td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-medium',
                      m.resolved ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700',
                    )}
                  >
                    {m.resolved ? 'Resolved' : 'Open'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <SupportMessageActions messageId={m.id} resolved={m.resolved} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
