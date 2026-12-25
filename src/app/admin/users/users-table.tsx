'use client';

import { Fragment, useMemo, useState } from 'react';

import { cn, formatDate } from '@/lib/utils';

import { CreateProProfileForm } from './create-pro-profile-form';
import { DeleteUserButton } from './delete-user-button';
import { RoleSwitch } from './role-switch';
import { SuspendButton } from './suspend-button';

interface CategoryOption {
  id: string;
  name: string;
}

type AccountRole = 'CUSTOMER' | 'PRO' | 'INSPECTOR' | 'ADMIN';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: AccountRole;
  suspended: boolean;
  createdAt: string;
  hasProProfile: boolean;
}

const ROLE_FILTERS: { key: AccountRole | 'ALL'; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'CUSTOMER', label: 'Customers' },
  { key: 'PRO', label: 'Pros' },
  { key: 'INSPECTOR', label: 'Inspectors' },
  { key: 'ADMIN', label: 'Admins' },
];

export function UsersTable({
  users,
  categories,
  currentUserId,
}: {
  users: UserRow[];
  categories: CategoryOption[];
  currentUserId?: string;
}) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<AccountRole | 'ALL'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.phone ?? '').includes(q)
      );
    });
  }, [users, search, roleFilter]);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name, email, phone…"
          aria-label="Search users"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900 sm:max-w-xs"
        />
        <div className="flex flex-shrink-0 flex-wrap gap-1.5">
          {ROLE_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setRoleFilter(f.key)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-semibold',
                roleFilter === f.key ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-gray-100 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Contact</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Joined</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No users match your search.
                </td>
              </tr>
            )}
            {filtered.map((u) => {
              const expanded = expandedId === u.id;
              const needsProProfile = u.role === 'PRO' && !u.hasProProfile;
              const isSelf = u.id === currentUserId;
              return (
                <Fragment key={u.id}>
                  <tr className="border-b border-gray-100 align-top last:border-0 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900">{u.name}</span>
                        {u.suspended && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                            Suspended
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      <a href={`mailto:${u.email}`} className="hover:text-brand-700 hover:underline">
                        {u.email}
                      </a>
                      {u.phone && (
                        <div className="text-xs text-gray-500">
                          <a href={`tel:${u.phone}`} className="hover:text-brand-700 hover:underline">
                            {u.phone}
                          </a>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{u.role}</td>
                    <td className="px-4 py-3 text-gray-600">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3">
                      {!isSelf && (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {u.role !== 'ADMIN' && (
                            <RoleSwitch userId={u.id} role={u.role as 'CUSTOMER' | 'PRO' | 'INSPECTOR'} />
                          )}
                          <SuspendButton userId={u.id} suspended={u.suspended} />
                          {needsProProfile && (
                            <button
                              type="button"
                              onClick={() => setExpandedId(expanded ? null : u.id)}
                              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                              {expanded ? 'Close' : 'Set up pro profile'}
                            </button>
                          )}
                          <DeleteUserButton userId={u.id} name={u.name} />
                        </div>
                      )}
                    </td>
                  </tr>
                  {expanded && needsProProfile && (
                    <tr className="border-b border-gray-100 bg-gray-50 last:border-0">
                      <td colSpan={5} className="px-4 py-4">
                        <CreateProProfileForm
                          userId={u.id}
                          defaultBusinessName={u.name}
                          categories={categories}
                          onClose={() => setExpandedId(null)}
                        />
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
