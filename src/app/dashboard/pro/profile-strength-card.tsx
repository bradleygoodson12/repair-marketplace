import Link from 'next/link';

import { Card, CardContent } from '@/components/ui/card';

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
    <Card className="mb-4 border-brand-200 bg-brand-50/40">
      <CardContent>
        <p className="font-semibold text-gray-900">
          Strengthen your profile — {items.length - remaining.length}/{items.length} done
        </p>
        <p className="mb-3 text-sm text-gray-600">
          Pros with a complete profile get noticed and chosen more often.
        </p>
        <ul className="flex flex-col gap-1.5">
          {remaining.map((item) => (
            <li key={item.label}>
              <Link href={item.href} className="text-sm font-medium text-brand-700 hover:underline">
                + {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
