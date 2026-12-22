import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Inspector Referral Program in Charleston, SC',
  description:
    'A free referral link for every home inspection you do in Charleston, SC and the Lowcountry, plus a place to recommend the contractors you already trust.',
  alternates: { canonical: '/inspector/signup' },
};

const steps = [
  { title: 'Get your referral link', body: 'A QR code and link, yours alone — share it with clients after every inspection.' },
  { title: 'Clients upload their report', body: "They scan it, upload the report, and get matched with vetted local pros — no extra work for you." },
  { title: 'Recommend your contractors', body: 'Already have trades you trust? Add them from your dashboard and we’ll invite them to join as pros.' },
];

export default function InspectorSignupLandingPage() {
  return (
    <div>
      <section className="bg-gray-950">
        <div className="mx-auto max-w-3xl px-4 py-20 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Give your clients a next step with <span className="text-brand-400">Repair Bee</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-gray-400">
            A free referral link for every inspection you do, plus a place to recommend the contractors you already
            trust.
          </p>
          <Link href="/signup?role=INSPECTOR">
            <Button size="lg" className="mt-8">
              Sign up as an inspector
            </Button>
          </Link>
          <video
            controls
            playsInline
            preload="metadata"
            poster="/email-video-thumbnail-customer.jpg"
            className="mx-auto mt-10 w-full max-w-2xl rounded-xl border border-gray-800"
          >
            <source src="/customer-explainer.mp4" type="video/mp4" />
          </video>
          <p className="mx-auto mt-3 max-w-md text-xs text-gray-400">
            What your client sees after you share their referral link.
          </p>
          <p className="mx-auto mt-4 max-w-md text-xs text-gray-400">
            By signing up, you agree to only share a client&apos;s information or inspection report through Repair
            Bee with that client&apos;s explicit consent. See our{' '}
            <Link href="/terms" className="underline hover:text-gray-300">
              Terms of Service
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16">
        <div className="grid gap-6 sm:grid-cols-3">
          {steps.map((s, i) => (
            <Card key={s.title}>
              <CardContent className="p-6">
                <span className="mb-4 flex h-9 w-9 items-center justify-center rounded-full bg-gray-950 text-sm font-bold text-brand-400">
                  {i + 1}
                </span>
                <h2 className="mb-1.5 font-semibold text-gray-900">{s.title}</h2>
                <p className="text-sm text-gray-600">{s.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="mt-6 border-brand-200 bg-brand-50">
          <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
            <h3 className="font-bold text-gray-900">Free, no commissions</h3>
            <p className="max-w-md text-sm text-gray-600">
              There's no cost to you, ever — just a simple way to point clients toward their next step, and get the
              contractors you already recommend onto the platform.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
