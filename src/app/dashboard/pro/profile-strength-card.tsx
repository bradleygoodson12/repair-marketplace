import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

import { darkCard, darkHeading, darkMuted } from './dark-theme';

interface ChecklistItem {
  label: string;
  done: boolean;
  href: string;
}

// Server component — pure derived-data display, no client interactivity of
// its own (each item just links into EditProfileToggle's deep-link params).
export function ProfileStrengthCard({ items }: { items: ChecklistItem[] }) {
  const remaining = items.filter((item) => !item.done);
  if (remaining.length === 0) return null;

  return (
    <Card className={cn('mb-4', darkCard)}>
      <CardContent>
        <p className={cn('font-semibold', darkHeading)}>
          Strengthen your profile — {items.length - remaining.length}/{items.length} done
        </p>
        <p className={cn('mb-3 text-sm', darkMuted)}>
          Pros with a complete profile get noticed and chosen more often.
        </p>
        <ul className="flex flex-col gap-1.5">
          {remaining.map((item) => (
            <li key={item.label}>
              <Link href={item.href} className="text-sm font-medium text-brand-400 hover:underline">
                + {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
