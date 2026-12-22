import type { Metadata } from 'next';
import Link from 'next/link';
import { ClipboardList, Users } from 'lucide-react';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { HeroGlowBackground } from '@/components/hero-glow-background';
import { ReferralCapture } from '@/components/referral-capture';
import { QUOTE_PRICE_CENTS, SUBSCRIPTION_PRICE_CENTS } from '@/lib/pricing';
import { getProSignupStats, proCountMessage, requestCountMessage } from '@/lib/pro-signup-stats';

export const metadata: Metadata = {
  title: 'Become a Repair Pro in Charleston, SC',
  description:
    'Get matched with homeowners who need your services in Charleston, SC and the Lowcountry. Send quotes, get paid directly — no commissions, ever.',
  alternates: { canonical: '/pro/signup' },
};

const steps = [
  { title: 'Get matched', body: 'See job requests that match your service categories and area.' },
  { title: 'Send quotes', body: 'Message customers and send a price & timeline.' },
  { title: 'Get paid directly', body: "Customers pay you directly — no commissions on the job itself." },
];

export default async function ProSignupLandingPage() {
  const quotePriceDollars = QUOTE_PRICE_CENTS / 100;
  const subscriptionPriceDollars = SUBSCRIPTION_PRICE_CENTS / 100;
  const stats = await getProSignupStats();

  return (
    <div>
      <Suspense fallback={null}>
        <ReferralCapture />
      </Suspense>
      <section className="relative overflow-hidden bg-gray-950">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r from-brand-600 via-brand-400 to-brand-600"
        />
        <HeroGlowBackground />
        <div className="relative mx-auto max-w-4xl px-4 py-20 text-center">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-400/35 bg-brand-500/10 py-1.5 pl-2.5 pr-3.5 text-xs font-semibold text-brand-300">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-3.5 w-3.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 21s-6.5-4.35-9-8.5C1.1 8.5 2.8 5 6 5c1.8 0 3.1 1 4 2.3C10.9 6 12.2 5 14 5c3.2 0 4.9 3.5 3 7.5-2.5 4.15-9 8.5-9 8.5Z" />
            </svg>
            No commissions, ever
          </span>
          <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Grow your business with <span className="text-brand-400">Repair Bee</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg text-gray-300">
            Get matched with local homeowners who need your services, send quotes, and get paid directly — no
            commissions, ever.
          </p>
          <Link href="/signup?role=PRO">
            <Button
              size="lg"
              className="mt-8 rounded-full px-8 shadow-[0_8px_24px_-6px_rgba(240,180,41,0.4)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-8px_rgba(240,180,41,0.55)]"
            >
              Sign up as a pro
            </Button>
          </Link>
          <video
            controls
            playsInline
            preload="metadata"
            poster="/email-video-thumbnail-pro.jpg"
            className="mx-auto mt-10 w-full max-w-2xl rounded-xl border border-gray-800"
          >
            <source src="/pro-explainer.mp4" type="video/mp4" />
          </video>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16">
        <div className="mb-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center sm:gap-10">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-medium text-gray-700">{proCountMessage(stats.verifiedProCount)}</p>
          </div>
          {stats.showRequestCount && (
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium text-gray-700">{requestCountMessage(stats.recentRequestCount)}</p>
            </div>
          )}
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          {steps.map((s, i) => (
            <Card key={s.title}>
              <CardContent className="p-6">
                <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-gray-950 text-sm font-bold text-brand-400">
                  {i + 1}
                </span>
                <h2 className="mb-1.5 font-display font-semibold text-gray-900">{s.title}</h2>
                <p className="text-sm text-gray-600">{s.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-6 border-brand-200 bg-brand-50">
          <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
            <h3 className="font-display font-bold text-gray-900">Your first quote is free</h3>
            <p className="max-w-md text-sm text-gray-600">
              Every job lead in your area is free to browse, and your very first quote costs nothing. After that,
              you're only charged ${quotePriceDollars} the moment you actually send a quote — nothing up front, no
              cost for leads you skip.
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Bidding on a lot of jobs? Switch to our early-bird subscription rate of ${subscriptionPriceDollars}
              /month any time for unlimited quotes — introductory pricing, may go up later.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
