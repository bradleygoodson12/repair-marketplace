import type { Metadata } from 'next';
import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { notFound } from 'next/navigation';

import { AttachmentThumb } from '@/components/attachment-thumb';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ReportButton } from '@/components/report-button';
import { StarRating } from '@/components/star-rating';
import { authOptions } from '@/lib/auth';
import { siteUrl } from '@/lib/site';
import { formatCents, formatDate } from '@/lib/utils';
import { prisma } from '@/lib/prisma';

import { ReviewReplySection } from './review-reply-section';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const pro = await prisma.proProfile.findUnique({
    where: { id },
    include: { categories: { include: { category: true } } },
  });
  if (!pro) return {};
  const categoryNames = pro.categories.map((c) => c.category.name).join(', ');
  return {
    title: pro.businessName,
    description: `${pro.businessName} — ${categoryNames || 'home repair pro'} on Repair Bee, serving within ${pro.serviceRadiusMiles} miles of ${pro.serviceZip}. ${pro.bio}`.slice(0, 300),
    alternates: { canonical: `/pros/${id}` },
  };
}

export default async function ProProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pro = await prisma.proProfile.findUnique({
    where: { id },
    include: {
      categories: { include: { category: true } },
      reviews: { include: { customer: true }, orderBy: { createdAt: 'desc' }, take: 10 },
      portfolioPhotos: { orderBy: { order: 'asc' } },
    },
  });

  if (!pro) notFound();

  const session = await getServerSession(authOptions);
  const isOwner = session?.user?.id === pro.userId;

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: pro.businessName,
    description: pro.bio,
    image: pro.photoUrl ?? undefined,
    url: `${siteUrl()}/pros/${pro.id}`,
    address: {
      '@type': 'PostalAddress',
      postalCode: pro.serviceZip,
      addressRegion: 'SC',
      addressCountry: 'US',
    },
    areaServed: `${pro.serviceRadiusMiles} mile radius of ${pro.serviceZip}`,
    ...(pro.hourlyRateCents && { priceRange: `${formatCents(pro.hourlyRateCents)}/hr` }),
    ...(pro.reviewCount > 0 && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: pro.avgRating,
        reviewCount: pro.reviewCount,
      },
    }),
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {pro.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pro.photoUrl} alt="" className="h-14 w-14 flex-shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-gray-950 text-lg font-bold text-brand-400">
              {pro.businessName.charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{pro.businessName}</h1>
            <div className="mt-1 flex items-center gap-3">
              <StarRating rating={pro.avgRating} count={pro.reviewCount} />
              {pro.verified && (
                <span className="flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3">
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Verified pro
                </span>
              )}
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
              {pro.stripeConnectDetailsSubmitted && (
                <span className="flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-800">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3">
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Stripe-verified business
                </span>
              )}
            </div>
          </div>
        </div>
        <Link href={`/request/new?proId=${pro.id}`}>
          <Button size="lg">Request a quote</Button>
        </Link>
      </div>

      <Card className="mb-6">
        <CardContent className="flex flex-col gap-4">
          <p className="text-gray-700">{pro.bio}</p>
          <div className="flex flex-wrap gap-4 text-sm text-gray-600">
            <span>{pro.yearsExperience} years experience</span>
            {pro.hourlyRateCents && <span>{formatCents(pro.hourlyRateCents)}/hr</span>}
            <span>Services within {pro.serviceRadiusMiles} miles of {pro.serviceZip}</span>
            {pro.licenseNumber && <span>License #{pro.licenseNumber}</span>}
          </div>
          {(pro.isLicensed || pro.isInsured) && (
            <p className="text-xs text-gray-500">
              Licensed and insured status is self-reported by the pro and not verified by Repair Bee. It is the
              client's sole responsibility to verify a pro's licensing and insurance before hiring.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {pro.categories.map((c) => (
              <span
                key={c.categoryId}
                className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700"
              >
                {c.category.icon} {c.category.name}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {pro.googleReviewUrl && (
        <Card className="mb-6">
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-gray-900">Google reviews</h2>
              <a
                href={pro.googleReviewUrl}
                target="_blank"
                rel="noreferrer"
                className="flex-shrink-0 text-sm font-medium text-brand-600 hover:underline"
              >
                View on Google →
              </a>
            </div>
            {pro.googleRating != null && pro.googleReviewCount != null && (
              <StarRating rating={pro.googleRating} count={pro.googleReviewCount} />
            )}
            <p className="text-xs text-gray-500">
              Self-reported by the pro
              {pro.googleReviewsUpdatedAt ? `, as of ${formatDate(pro.googleReviewsUpdatedAt)}` : ''} — not verified
              or automatically updated by Repair Bee.
            </p>
          </CardContent>
        </Card>
      )}

      {pro.portfolioPhotos.length > 0 && (
        <div className="mb-6">
          <h2 className="mb-3 text-lg font-bold text-gray-900">Past work</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {pro.portfolioPhotos.map((photo) => (
              <a
                key={photo.id}
                href={photo.url}
                target="_blank"
                rel="noreferrer"
                className="block self-start overflow-hidden rounded-lg"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={photo.caption ?? ''}
                  className="aspect-square w-full object-cover transition hover:opacity-90"
                />
                {photo.caption && (
                  <p className="mt-1 truncate text-xs text-gray-500" title={photo.caption}>
                    {photo.caption}
                  </p>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      {session?.user && (
        <div className="mb-6 flex justify-end">
          <ReportButton targetUserId={pro.userId} label="Report this pro" />
        </div>
      )}

      <h2 className="mb-4 text-lg font-bold text-gray-900">Reviews</h2>
      {pro.reviews.length === 0 ? (
        <p className="text-gray-500">No reviews yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {pro.reviews.map((r) => (
            <Card key={r.id}>
              <CardContent>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-medium text-gray-900">{r.customer.name}</span>
                  <span className="text-xs text-gray-500">{formatDate(r.createdAt)}</span>
                </div>
                <StarRating rating={r.rating} />
                {r.comment && <p className="mt-2 text-sm text-gray-600">{r.comment}</p>}
                {r.photoUrls.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.photoUrls.map((url) => (
                      <AttachmentThumb key={url} url={url} />
                    ))}
                  </div>
                )}
                <ReviewReplySection
                  reviewId={r.id}
                  businessName={pro.businessName}
                  proReply={r.proReply}
                  proReplyAt={r.proReplyAt ? r.proReplyAt.toISOString() : null}
                  isOwner={isOwner}
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
