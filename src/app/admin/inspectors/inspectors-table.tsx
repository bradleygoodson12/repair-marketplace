'use client';

import Link from 'next/link';
import { Fragment, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface InspectorRow {
  id: string;
  slug: string;
  companyName: string;
  active: boolean;
  isSelfServe: boolean;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  referred: number;
  converted: number;
  qrDataUrl: string;
}

export function InspectorsTable({ inspectors }: { inspectors: InspectorRow[] }) {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inspectors;
    return inspectors.filter(
      (i) =>
        i.companyName.toLowerCase().includes(q) ||
        (i.contactName ?? '').toLowerCase().includes(q) ||
        (i.contactEmail ?? '').toLowerCase().includes(q) ||
        i.slug.toLowerCase().includes(q),
    );
  }, [inspectors, search]);

  if (inspectors.length === 0) {
    return <p className="text-sm text-gray-500">No inspector partners yet.</p>;
  }

  return (
    <div>
      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search inspector partners by company, contact, email…"
        aria-label="Search inspector partners"
        className="mb-4 sm:max-w-xs"
      />

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Company</th>
              <th className="px-4 py-3 font-semibold">Contact</th>
              <th className="px-4 py-3 font-semibold">Public link</th>
              <th className="px-4 py-3 font-semibold">Referrals</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No inspector partners match your search.
                </td>
              </tr>
            )}
            {filtered.map((inspector) => {
              const expanded = expandedId === inspector.id;
              return (
                <Fragment key={inspector.id}>
                  <tr className="border-b border-gray-100 align-top last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">{inspector.companyName}</span>
                        {!inspector.active && (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                            Inactive
                          </span>
                        )}
                      </div>
                      <span className="mt-1 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800">
                        {inspector.isSelfServe ? 'Self-serve' : 'Admin-created'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {inspector.contactName && <div>{inspector.contactName}</div>}
                      {inspector.contactEmail && (
                        <a
                          href={`mailto:${inspector.contactEmail}`}
                          className="text-xs hover:text-brand-700 hover:underline"
                        >
                          {inspector.contactEmail}
                        </a>
                      )}
                      {inspector.contactPhone && (
                        <div className="text-xs text-gray-500">{inspector.contactPhone}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/inspectors/${inspector.slug}`}
                        className="font-mono text-xs text-brand-700 hover:underline"
                      >
                        /inspectors/{inspector.slug}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {inspector.referred} referred · {inspector.converted} booked
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setExpandedId(expanded ? null : inspector.id)}
                        >
                          {expanded ? 'Close' : 'View QR'}
                        </Button>
                        <a
                          href={inspector.qrDataUrl}
                          download={`repair-bee-qr-${inspector.slug}.png`}
                          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Download QR
                        </a>
                      </div>
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                      <td colSpan={5} className="px-4 py-4">
                        <div className="flex items-center gap-4">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={inspector.qrDataUrl}
                            alt={`QR code for ${inspector.companyName}`}
                            className="h-32 w-32 flex-shrink-0 rounded border border-gray-200"
                          />
                          <p className="text-sm text-gray-600">
                            Scanning this code takes a client straight to {inspector.companyName}&apos;s public page
                            at <span className="font-mono text-xs">/inspectors/{inspector.slug}</span>.
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
