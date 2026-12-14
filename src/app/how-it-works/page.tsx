import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { HeroGlowBackground } from '@/components/hero-glow-background';

export const metadata: Metadata = {
  title: 'How It Works',
  description:
    'How Repair Bee works for homeowners and repair pros — post a job, get quotes from verified local pros, and book with confidence.',
};

const homeownerSteps = [
  'Post a repair job with a description, photos, and your address.',
  'Verified local pros send you quotes with pricing and timelines.',
  'Compare quotes, message pros with questions, and accept the one you like.',
  'Schedule the work and pay your pro directly — Repair Bee never touches that payment.',
  'Leave a review after the job is done to help other homeowners.',
];

const proSteps = [
  'Create a pro profile and pick the categories you service.',
  'Subscribe to unlock job leads from homeowners near you in real time.',
  'Send quotes and message customers directly on the platform.',
  'Get booked and paid directly by the customer — no commissions, no chasing invoices.',
];

function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="flex flex-col gap-5">
      {steps.map((step, i) => (
        <li key={step} className="flex gap-4">
          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gray-950 text-sm font-bold text-brand-400">
            {i + 1}
          </span>
          <p className="pt-1 text-gray-700">{step}</p>
        </li>
      ))}
    </ol>
  );
}

export default function HowItWorksPage() {
  return (
    <div>
      <section className="relative overflow-hidden bg-gray-950">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r from-brand-600 via-brand-400 to-brand-600"
        />
        <HeroGlowBackground />
        <div className="relative mx-auto max-w-5xl px-4 py-16 text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            How Repair Bee works
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-lg text-gray-300">
            A straightforward path for homeowners to get repairs done, and for pros to grow their business.
          </p>
          <video
            controls
            playsInline
            preload="metadata"
            className="mx-auto mt-10 w-full max-w-2xl rounded-xl border border-gray-800"
          >
            <source src="/customer-explainer.mp4" type="video/mp4" />
          </video>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16">
        <div className="grid gap-8 md:grid-cols-2">
          <Card>
            <CardContent className="p-8">
              <h2 className="mb-6 font-display text-xl font-bold text-gray-900">For homeowners</h2>
              <StepList steps={homeownerSteps} />
              <Link href="/request/new">
                <Button className="mt-8 w-full rounded-full">Post a job</Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-8">
              <h2 className="mb-6 font-display text-xl font-bold text-gray-900">For repair pros</h2>
              <StepList steps={proSteps} />
              <Link href="/pro/signup">
                <Button variant="secondary" className="mt-8 w-full rounded-full">
                  Become a pro
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
