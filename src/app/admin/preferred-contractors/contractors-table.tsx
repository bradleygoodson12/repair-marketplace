'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { cn, formatDate } from '@/lib/utils';

export interface ContractorRow {
  id: string;
  contractorName: string;
  contractorEmail: string;
  contractorPhone: string | null;
  status: string;
  inviteeNudgeSentAt: string | null;
  joinedProProfileId: string | null;
  joinedProProfileVerified: boolean;
  categoryName: string | null;
  submitter: string;
  invitedAt: string;
}

export function ContractorsTable({ contractors }: { contractors: ContractorRow[] }) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contractors;
    return contractors.filter(
      (c) =>
        c.contractorName.toLowerCase().includes(q) ||
        c.contractorEmail.toLowerCase().includes(q) ||
        (c.categoryName ?? '').toLowerCase().includes(q) ||
        c.submitter.toLowerCase().includes(q),
    );
  }, [contractors, search]);

  return (
    <div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search contractors by name, email, category, recommender…"
        aria-label="Search contractors"
        className="mb-4 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:max-w-xs"
      />

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Contractor</th>
              <th className="px-4 py-3 font-semibold">Contact</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Recommended by</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No contractors match your search.
                </td>
              </tr>
            )}
            {filtered.map((c) => (
              <tr
                key={c.id}
                className={cn(
                  'border-b border-gray-100 align-top last:border-0 hover:bg-gray-50',
                  c.status === 'JOINED' && 'bg-gray-50',
                )}
              >
                <td className="px-4 py-3 font-medium text-gray-900">{c.contractorName}</td>
                <td className="px-4 py-3 text-gray-600">
                  <a href={`mailto:${c.contractorEmail}`} className="hover:text-brand-700 hover:underline">
                    {c.contractorEmail}
                  </a>
                  {c.contractorPhone && (
                    <div className="text-xs text-gray-500">
                      <a href={`tel:${c.contractorPhone}`} className="hover:text-brand-700 hover:underline">
                        {c.contractorPhone}
                      </a>
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-600">{c.categoryName ?? '—'}</td>
                <td className="px-4 py-3 text-gray-600">
                  <div>{c.submitter}</div>
                  <div className="text-xs text-gray-500">{formatDate(c.invitedAt)}</div>
                </td>
                <td className="px-4 py-3">
                  {c.status !== 'JOINED' ? (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                      {c.inviteeNudgeSentAt ? `Invited · Reminded ${formatDate(c.inviteeNudgeSentAt)}` : 'Invited'}
                    </span>
                  ) : c.joinedProProfileId ? (
                    c.joinedProProfileVerified ? (
                      <Link
                        href={`/pros/${c.joinedProProfileId}`}
                        className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800 hover:underline"
                      >
                        Joined · Verified
                      </Link>
                    ) : (
                      <Link
                        href="/admin/pros"
                        className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 hover:underline"
                      >
                        Joined · Needs verification
                      </Link>
                    )
                  ) : (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                      Joined
                    </span>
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
