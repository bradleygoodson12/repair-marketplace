'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/pros', label: 'Pros' },
  { href: '/admin/requests', label: 'Listings' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/reports', label: 'Reports' },
  { href: '/admin/support', label: 'Support' },
  { href: '/admin/inspectors', label: 'Inspectors' },
  { href: '/admin/preferred-contractors', label: 'Contractors' },
  { href: '/admin/invites', label: 'Invites' },
  { href: '/admin/monthly-report', label: 'Monthly report' },
  { href: '/admin/market-requests', label: 'Market requests' },
  { href: '/admin/errors', label: 'Errors' },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex gap-6 text-sm font-medium">
      {links.map((link) => {
        const active = link.href === '/admin' ? pathname === '/admin' : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn('transition-colors', active ? 'text-brand-400' : 'text-gray-400 hover:text-white')}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
