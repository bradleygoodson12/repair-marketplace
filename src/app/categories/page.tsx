import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { CategoryGrid } from '@/components/category-grid';
import { isInLaunchArea } from '@/lib/launch-area';
import { prisma } from '@/lib/prisma';

export const metadata: Metadata = {
  title: 'Browse Repair Services in Charleston, SC',
  description:
    'Browse every repair category on Repair Bee and find verified local pros near you in Charleston, SC and the Lowcountry.',
  alternates: { canonical: '/categories' },
};

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ zip?: string }>;
}) {
  const { zip } = await searchParams;
  // Caught here (rather than only at request-submission time, where this
  // same gate already exists) so a zip search from the homepage gets a
  // friendly, marketable landing page instead of browsing a full category
  // grid for pros that can't actually serve them.
  if (zip && !isInLaunchArea(zip)) {
    redirect(`/not-available?zip=${encodeURIComponent(zip)}`);
  }
  const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">All services</h1>
      {zip && (
        <p className="mb-6 text-sm text-gray-500">
          Pick a category to see pros near {zip}.
        </p>
      )}
      <CategoryGrid categories={categories} zip={zip} />
    </div>
  );
}
