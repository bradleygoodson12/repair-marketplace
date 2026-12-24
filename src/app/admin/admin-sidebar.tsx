'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ClipboardCheck,
  ExternalLink,
  Flag,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  ListChecks,
  Mail,
  MapPin,
  Menu,
  Users,
  Wrench,
  X,
} from 'lucide-react';

import { Logo } from '@/components/logo';
import { cn } from '@/lib/utils';

const NAV_GROUPS: { label: string; items: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[] }[] = [
  {
    label: 'Overview',
    items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'People',
    items: [
      { href: '/admin/users', label: 'Users', icon: Users },
      { href: '/admin/pros', label: 'Pros', icon: Wrench },
      { href: '/admin/inspectors', label: 'Inspectors', icon: ClipboardCheck },
    ],
  },
  {
    label: 'Growth',
    items: [
      { href: '/admin/invites', label: 'Invites', icon: Mail },
      { href: '/admin/preferred-contractors', label: 'Contractors', icon: Building2 },
      { href: '/admin/monthly-report', label: 'Monthly report', icon: BarChart3 },
      { href: '/admin/market-requests', label: 'Market requests', icon: MapPin },
    ],
  },
  {
    label: 'Operations',
    items: [
      { href: '/admin/requests', label: 'Listings', icon: ListChecks },
      { href: '/admin/categories', label: 'Categories', icon: LayoutGrid },
    ],
  },
  {
    label: 'Trust & safety',
    items: [
      { href: '/admin/reports', label: 'Reports', icon: Flag },
      { href: '/admin/errors', label: 'Errors', icon: AlertTriangle },
      { href: '/admin/support', label: 'Support', icon: LifeBuoy },
    ],
  },
];

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(
        'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors',
        active ? 'bg-brand-500/10 text-white' : 'text-gray-400 hover:bg-gray-900 hover:text-gray-100',
      )}
    >
      <span className={cn('h-4 w-0.5 flex-shrink-0 rounded-full', active ? 'bg-brand-400' : 'bg-transparent')} />
      <Icon className={cn('h-[15px] w-[15px] flex-shrink-0', active ? 'text-brand-400' : 'text-gray-500')} />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function SidebarContent({ pathname, name, onNavigate }: { pathname: string; name: string; onNavigate: () => void }) {
  return (
    <div className="flex min-h-full flex-col justify-between">
      <div>
        <div className="flex items-center gap-2 px-4 pb-3 pt-5">
          <Logo size={24} />
        </div>
        <div className="px-4 pb-3">
          <span className="rounded-full border border-brand-400/30 bg-brand-500/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-400">
            Admin
          </span>
        </div>

        <nav className="flex flex-col gap-4 px-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-gray-400">
                {group.label}
              </div>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
                  return (
                    <NavLink
                      key={item.href}
                      href={item.href}
                      label={item.label}
                      icon={item.icon}
                      active={active}
                      onNavigate={onNavigate}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-gray-900 p-3.5">
        <div className="flex items-center gap-2.5 px-1 pb-2">
          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-gray-900 text-xs font-bold text-brand-400">
            {name.charAt(0).toUpperCase()}
          </span>
          <span className="truncate text-[13px] font-medium text-gray-200">{name}</span>
        </div>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-400 hover:bg-gray-900 hover:text-gray-100"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          View live site
        </a>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: '/' })}
          className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-gray-400 hover:bg-gray-900 hover:text-gray-100"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

export function AdminSidebar({ name }: { name: string }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-gray-900 bg-gray-950 px-4 py-3 md:hidden">
        <Logo size={22} />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-300 hover:bg-gray-900"
          aria-label="Open admin menu"
          aria-expanded={mobileOpen}
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="h-full w-72 flex-shrink-0 overflow-y-auto bg-gray-950">
            <div className="flex justify-end p-3">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-300 hover:bg-gray-900"
                aria-label="Close admin menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent pathname={pathname ?? ''} name={name} onNavigate={() => setMobileOpen(false)} />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} aria-hidden />
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 flex-shrink-0 border-r border-gray-900 bg-gray-950 md:block">
        <SidebarContent pathname={pathname ?? ''} name={name} onNavigate={() => {}} />
      </aside>
    </>
  );
}
