'use client';

import Link from 'next/link';
import { Fragment, useMemo, useState } from 'react';

import { AttachmentThumb } from '@/components/attachment-thumb';
import { StarRating } from '@/components/star-rating';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

import { EditProForm } from './edit-pro-form';
import { VerifyButton } from './verify-button';

interface CategoryOption {
  id: string;
  name: string;
}

export interface ProRow {
  id: string;
  businessName: string;
  verified: boolean;
  isLicensed: boolean;
  isInsured: boolean;
  email: string;
  phone: string | null;
  serviceZip: string;
  categoryNames: string[];
  categoryIds: string[];
  licenseNumber: string | null;
  billingMode: 'SUBSCRIPTION' | 'PAY_PER_QUOTE';
  subscriptionStatus: string;
  avgRating: number;
  reviewCount: number;
  licenseDocumentUrls: string[];
  bio: string;
  yearsExperience: number;
  hourlyRateCents: number | null;
  serviceRadiusMiles: number;
}

const STATUS_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'VERIFIED', label: 'Verified' },
  { key: 'PENDING', label: 'Pending' },
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number]['key'];

export function ProsTable({ pros, categories }: { pros: ProRow[]; categories: CategoryOption[] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pros.filter((pro) => {
      if (statusFilter === 'VERIFIED' && !pro.verified) return false;
      if (statusFilter === 'PENDING' && pro.verified) return false;
      if (!q) return true;
      return (
        pro.businessName.toLowerCase().includes(q) ||
        pro.email.toLowerCase().includes(q) ||
        pro.serviceZip.includes(q) ||
        pro.categoryNames.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [pros, search, statusFilter]);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search pros by name, email, category, zip…"
          className="sm:max-w-xs"
          aria-label="Search pros"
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
        <table className="w-full min-w-[840px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Business</th>
              <th className="px-4 py-3 font-semibold">Contact</th>
              <th className="px-4 py-3 font-semibold">Categories</th>
              <th className="px-4 py-3 font-semibold">Rating</th>
              <th className="px-4 py-3 font-semibold">Billing</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  No pros match your search.
                </td>
              </tr>
            )}
            {filtered.map((pro) => {
              const expanded = expandedId === pro.id;
              return (
                <Fragment key={pro.id}>
                  <tr className="border-b border-gray-100 align-top last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <Link href={`/pros/${pro.id}`} className="font-semibold text-gray-900 hover:underline">
                        {pro.businessName}
                      </Link>
                      {(pro.isLicensed || pro.isInsured) && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {pro.isLicensed && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                              Licensed
                            </span>
                          )}
                          {pro.isInsured && (
                            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                              Insured
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <a href={`mailto:${pro.email}`} className="hover:text-brand-700 hover:underline">
                        {pro.email}
                      </a>
                      {pro.phone && (
                        <div className="text-xs text-gray-500">
                          <a href={`tel:${pro.phone}`} className="hover:text-brand-700 hover:underline">
                            {pro.phone}
                          </a>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <div>{pro.serviceZip}</div>
                      <div className="text-xs text-gray-500">{pro.categoryNames.join(', ')}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StarRating rating={pro.avgRating} count={pro.reviewCount} />
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {pro.billingMode === 'SUBSCRIPTION' ? `Subscription (${pro.subscriptionStatus})` : 'Pay per quote'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-xs font-medium',
                          pro.verified ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700',
                        )}
                      >
                        {pro.verified ? 'Verified' : 'Pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setExpandedId(expanded ? null : pro.id)}
                        >
                          {expanded ? 'Close' : 'Edit'}
                        </Button>
                        <VerifyButton proId={pro.id} verified={pro.verified} />
                        <Link
                          href={`/admin/pros/${pro.id}/billing`}
                          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Billing
                        </Link>
                      </div>
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                      <td colSpan={7} className="px-4 py-4">
                        <EditProForm
                          proId={pro.id}
                          categories={categories}
                          initialValues={{
                            businessName: pro.businessName,
                            bio: pro.bio,
                            yearsExperience: pro.yearsExperience,
                            hourlyRateCents: pro.hourlyRateCents,
                            serviceZip: pro.serviceZip,
                            serviceRadiusMiles: pro.serviceRadiusMiles,
                            categoryIds: pro.categoryIds,
                            licenseNumber: pro.licenseNumber,
                            isLicensed: pro.isLicensed,
                            isInsured: pro.isInsured,
                          }}
                          onClose={() => setExpandedId(null)}
                        />
                        <p className="mt-2 text-xs text-gray-500">
                          Licensed and insured status are self-reported by the pro, not verified by Repair Bee.
                        </p>
                        {pro.licenseDocumentUrls.length > 0 && (
                          <div className="mt-3 border-t border-gray-200 pt-3">
                            <p className="mb-2 text-sm font-medium text-gray-700">Supporting documents:</p>
                            <div className="flex flex-wrap gap-2">
                              {pro.licenseDocumentUrls.map((url) => (
                                <AttachmentThumb key={url} url={url} />
                              ))}
                            </div>
                          </div>
                        )}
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
