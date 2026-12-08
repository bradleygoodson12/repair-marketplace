import type { RequestStatus } from '@prisma/client';
import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PreferredContractorsCard } from '@/components/preferred-contractors-card';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

import { InspectorProfileForm } from './inspector-profile-form';

const CONVERTED_STATUSES: RequestStatus[] = ['BOOKED', 'IN_PROGRESS', 'COMPLETED'];
// Hardcoded rather than NEXTAUTH_URL/siteUrl() — same reasoning as
// /admin/inspectors: this becomes a QR code the inspector hands to real
// clients, so it needs the actual public domain regardless of what
// NEXTAUTH_URL is internally configured as.
const PUBLIC_SITE_URL = 'https://www.repairbee.io';

export default async function InspectorDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect('/login');
  if (session.user.role === 'ADMIN') redirect('/admin');
  if (session.user.role === 'PRO') redirect('/dashboard/pro');
  if (session.user.role === 'CUSTOMER') redirect('/dashboard/customer');

  const inspector = await prisma.inspectorPartner.findUnique({ where: { userId: session.user.id } });

  if (!inspector) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <h1 className="mb-2 text-2xl font-bold text-gray-900">Set up your inspector profile</h1>
        <p className="mb-6 text-gray-600">
          Tell us your company name so we can create your referral link and dashboard.
        </p>
        <Card>
          <CardContent>
            <InspectorProfileForm />
          </CardContent>
        </Card>
      </div>
    );
  }

  const [referred, converted, contractors, categories] = await Promise.all([
    prisma.serviceRequest.count({ where: { referredByInspectorId: inspector.id } }),
    prisma.serviceRequest.count({
      where: { referredByInspectorId: inspector.id, status: { in: CONVERTED_STATUSES } },
    }),
    prisma.preferredContractor.findMany({
      where: { submittedByInspectorId: inspector.id },
      include: { category: true },
      orderBy: { invitedAt: 'desc' },
    }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
  ]);

  const referralUrl = `${PUBLIC_SITE_URL}/inspectors/${inspector.slug}`;
  const qrDataUrl = await QRCode.toDataURL(referralUrl, { width: 200, margin: 1 });

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {inspector.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={inspector.logoUrl}
              alt={`${inspector.companyName} logo`}
              className="h-10 w-10 rounded border border-gray-200 object-contain"
            />
          )}
          <h1 className="text-2xl font-bold text-gray-900">{inspector.companyName}</h1>
        </div>
        <Link href="#edit-profile" className="text-sm font-medium text-brand-600 hover:underline">
          Edit profile
        </Link>
      </div>

      <Card className="mb-6">
        <CardContent className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt={`QR code for ${inspector.companyName}`}
            className="h-32 w-32 flex-shrink-0 rounded border border-gray-200"
          />
          <div className="min-w-0">
            <p className="mb-1 font-semibold text-gray-900">Your referral link</p>
            <p className="mb-2 text-sm text-gray-600">
              Share this with clients after an inspection — they upload their report and get matched with vetted
              local pros, tagged as referred by you.
            </p>
            <Link href={`/inspectors/${inspector.slug}`} className="font-mono text-xs text-brand-700 hover:underline">
              /inspectors/{inspector.slug}
            </Link>
            <a
              href={qrDataUrl}
              download={`repair-bee-qr-${inspector.slug}.png`}
              className="mt-1 block text-xs font-medium text-brand-700 hover:underline"
            >
              Download QR code
            </a>
            <p className="mt-2 text-sm text-gray-600">
              {referred} referred · {converted} booked
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardContent className="flex items-center justify-between gap-4">
          <div>
            <p className="mb-1 font-semibold text-gray-900">Upload an inspection report yourself</p>
            <p className="text-sm text-gray-600">
              Prefer to send it along right away? Upload the report, list who should receive the quotes — the
              agent, the buyer, or both — and we&apos;ll handle the rest. Quotes go straight to them, not to you.
            </p>
          </div>
          <Link href="/dashboard/inspector/upload" className="flex-shrink-0">
            <Button>Upload report</Button>
          </Link>
        </CardContent>
      </Card>

      <p className="mb-6 rounded-md bg-gray-50 p-3 text-sm text-gray-600">
        Reminder: only share a client&apos;s inspection report or personal information through Repair Bee with
        their explicit consent. See our{' '}
        <Link href="/terms" className="text-brand-700 underline">
          Terms of Service
        </Link>
        .
      </p>

      <div className="mb-6">
        <PreferredContractorsCard contractors={contractors} categories={categories} />
      </div>

      <Card id="edit-profile">
        <CardContent>
          <h3 className="mb-3 font-semibold text-gray-900">Edit profile</h3>
          <InspectorProfileForm
            initialCompanyName={inspector.companyName}
            initialContactName={inspector.contactName ?? ''}
            initialContactPhone={inspector.contactPhone ?? ''}
            initialLogoUrl={inspector.logoUrl}
          />
        </CardContent>
      </Card>
    </div>
  );
}
