import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { notFound } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';
import { getProSignupStats } from '@/lib/pro-signup-stats';

// Below this, naming the exact count reads as thin evidence rather than
// reassuring to a homebuyer deciding whether they'll actually get quotes --
// so we just fall back to the always-true, unquantified claim instead.
// Never inflate the number; only decide whether to show the real one.
const MIN_VERIFIED_PRO_COUNT_TO_DISPLAY = 5;

export default async function InspectorLandingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [inspector, stats] = await Promise.all([
    prisma.inspectorPartner.findUnique({ where: { slug, active: true } }),
    getProSignupStats(),
  ]);
  if (!inspector) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="mb-8 flex items-center gap-3">
        {inspector.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={inspector.logoUrl}
            alt={inspector.companyName}
            className="h-12 w-12 rounded-full border border-gray-200 object-contain"
          />
        )}
        <p className="text-sm font-medium text-gray-500">Brought to you by {inspector.companyName}</p>
      </div>

      <h1 className="mb-3 text-2xl font-bold text-gray-900">Already have your inspection report?</h1>
      <p className="mb-4 text-gray-600">
        Upload it and we&apos;ll pull out every repair item, match each one to the right type of local pro — from
        plumbing and electrical to roofing and HVAC — and get you free quotes, no obligation, and no need to re-type
        anything from the report by hand.
      </p>
      <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
        <ShieldCheck className="h-3.5 w-3.5" />
        Free for you, always — Repair Bee never charges homeowners to get quotes
      </p>

      <Card className="mb-6">
        <CardContent className="flex flex-col gap-3">
          <p className="font-semibold text-gray-900">How it works</p>
          <ul className="flex flex-col gap-2 text-sm text-gray-600">
            <li>1. Upload the inspection report {inspector.companyName} sent you.</li>
            <li>2. We read it and sort every repair into the right trade category.</li>
            <li>3. Review the list, then send it to verified pros near the property — all at once.</li>
          </ul>
        </CardContent>
      </Card>

      <Card className="mb-6 border-gray-200 bg-gray-50">
        <CardContent className="flex items-start gap-3">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <p className="text-sm text-gray-600">
            {stats.verifiedProCount >= MIN_VERIFIED_PRO_COUNT_TO_DISPLAY
              ? `${stats.verifiedProCount} verified local pros are already on Repair Bee, ready to quote on repairs near you.`
              : 'Every pro on Repair Bee is verified before they can quote on your repairs.'}
          </p>
        </CardContent>
      </Card>

      <Link href={`/request/upload?ref=${encodeURIComponent(inspector.slug)}`}>
        <Button size="lg">Upload my inspection report</Button>
      </Link>
    </div>
  );
}
