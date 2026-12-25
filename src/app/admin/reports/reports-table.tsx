'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { cn, formatDate } from '@/lib/utils';

import { ReportActions } from './report-actions';

export interface ReportRow {
  id: string;
  reasonLabel: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  targetUserName: string | null;
  targetUserEmail: string | null;
  targetRequestId: string | null;
  targetRequestTitle: string | null;
  details: string | null;
  reporterName: string;
  reporterEmail: string;
  createdAt: string;
}

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'RESOLVED', label: 'Resolved' },
  { key: 'DISMISSED', label: 'Dismissed' },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]['key'];

const STATUS_BADGE: Record<ReportRow['status'], string> = {
  OPEN: 'bg-amber-100 text-amber-700',
  RESOLVED: 'bg-green-100 text-green-700',
  DISMISSED: 'bg-gray-100 text-gray-600',
};

export function ReportsTable({ reports }: { reports: ReportRow[] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.reasonLabel.toLowerCase().includes(q) ||
        (r.targetUserName ?? '').toLowerCase().includes(q) ||
        (r.targetUserEmail ?? '').toLowerCase().includes(q) ||
        (r.targetRequestTitle ?? '').toLowerCase().includes(q) ||
        r.reporterName.toLowerCase().includes(q) ||
        r.reporterEmail.toLowerCase().includes(q) ||
        (r.details ?? '').toLowerCase().includes(q)
      );
    });
  }, [reports, search, statusFilter]);

  if (reports.length === 0) {
    return <p className="text-gray-500">No reports filed yet.</p>;
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reports by reason, person, job, details…"
          aria-label="Search reports"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:max-w-xs"
        />
        <div className="flex flex-shrink-0 flex-wrap gap-1.5">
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
        <table className="w-full min-w-[800px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Reason</th>
              <th className="px-4 py-3 font-semibold">Reported</th>
              <th className="px-4 py-3 font-semibold">Details</th>
              <th className="px-4 py-3 font-semibold">Filed by</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  No reports match your search.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr key={r.id} className={cn('border-b border-gray-100 align-top last:border-0', r.status !== 'OPEN' && 'bg-gray-50')}>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                    {r.reasonLabel}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-700">
                  {r.targetUserName && (
                    <div>
                      <span className="font-medium text-gray-900">{r.targetUserName}</span>
                      <div className="text-xs text-gray-500">{r.targetUserEmail}</div>
                    </div>
                  )}
                  {r.targetRequestId && r.targetRequestTitle && (
                    <Link href={`/requests/${r.targetRequestId}`} className="font-medium text-brand-600 hover:underline">
                      {r.targetRequestTitle}
                    </Link>
                  )}
                </td>
                <td className="max-w-xs px-4 py-3 text-gray-600">{r.details ? `"${r.details}"` : '—'}</td>
                <td className="px-4 py-3 text-gray-600">
                  <div>{r.reporterName}</div>
                  <div className="text-xs text-gray-500">{r.reporterEmail}</div>
                  <div className="mt-0.5 text-xs text-gray-500">{formatDate(r.createdAt)}</div>
                </td>
                <td className="px-4 py-3">
                  <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', STATUS_BADGE[r.status])}>
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  {r.status === 'OPEN' ? (
                    <div className="flex justify-end">
                      <ReportActions reportId={r.id} />
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
