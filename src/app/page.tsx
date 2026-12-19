import Link from 'next/link';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';

import { CategoryGrid } from '@/components/category-grid';
import { HeroGlowBackground } from '@/components/hero-glow-background';
import { ZipSearchForm } from '@/components/zip-search-form';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const trustPoints = ['Verified pro profiles', 'Free, no-obligation quotes', 'Message pros directly'];

// The homepage shows only these, in this order, with a link to the full
// list at /categories -- the full category grid there is ~40 cards, too
// long to put in front of every homepage visitor.
const POPULAR_CATEGORY_SLUGS = [
  'handyman',
  'plumbing',
  'electrical',
  'hvac',
  'roofing',
  'painting',
  'house-cleaning',
  'appliance-repair',
];

const steps = [
  {
    title: 'Submit your repair list',
    body: 'Submit your repair request line items and choose the corresponding contractor type(s) for each one.',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z"
      />
    ),
  },
  {
    title: 'Request estimates',
    body: 'Submit estimate requests to each contractor/trade — all in one go, with no repeat data entry.',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 12 3.269 3.126A59.768 59.768 0 0 1 21.485 12 59.77 59.77 0 0 1 3.27 20.876L5.999 12Zm0 0h7.5"
      />
    ),
  },
  {
    title: 'Pick your pro',
    body: 'Receive estimates quickly for each repair item and choose the contractor you want to schedule.',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
      />
    ),
  },
];

export default async function HomePage() {
  // Pros bid on jobs, they don't post them — the generic marketing homepage
  // (post-a-job CTAs, category browsing) has nothing for a logged-in pro, so
  // send them straight to their own dashboard instead of showing it.
  const session = await getServerSession(authOptions);
  if (session?.user?.role === 'PRO') redirect('/dashboard/pro');
  if (session?.user?.role === 'INSPECTOR') redirect('/dashboard/inspector');

  const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } });
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  const popularCategories = POPULAR_CATEGORY_SLUGS.map((slug) => categoryBySlug.get(slug)).filter(
    (c): c is NonNullable<typeof c> => c != null,
  );

  return (
    <div>
      <section className="relative overflow-hidden bg-gray-950">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 z-10 h-1 bg-gradient-to-r from-brand-600 via-brand-400 to-brand-600"
        />

        <HeroGlowBackground />

        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-14 px-4 py-20 lg:flex-row lg:items-center lg:gap-14 lg:py-28">
          {/* Copy column */}
          <div className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-400/35 bg-brand-500/10 py-1.5 pl-2.5 pr-3.5 text-xs font-semibold text-brand-300">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-3.5 w-3.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
              Every pro verified before they bid
            </span>

            <h1 className="font-display text-5xl font-bold leading-[1.04] tracking-tight text-white sm:text-6xl lg:text-[4.25rem]">
              Home Repairs, <span className="text-brand-400">Handled.</span>
            </h1>

            <p className="max-w-xl text-lg leading-relaxed text-gray-300">
              Get matched with verified pros near you — compare real quotes, message them directly, and book with
              confidence.
            </p>

            <div className="flex flex-col items-center gap-3.5 sm:flex-row">
              <Link
                href="/request/new"
                className="inline-flex items-center justify-center rounded-full bg-brand-500 px-7 py-3.5 text-base font-bold text-gray-950 shadow-[0_8px_24px_-6px_rgba(240,180,41,0.4)] transition-all hover:-translate-y-0.5 hover:bg-brand-400 hover:shadow-[0_12px_32px_-8px_rgba(240,180,41,0.55)]"
              >
                Post a job
              </Link>
              <Link
                href="/request/upload"
                className="inline-flex items-center justify-center rounded-full border border-gray-700 bg-transparent px-7 py-3.5 text-base font-semibold text-white transition-colors hover:border-gray-500 hover:bg-white/5"
              >
                Upload a repair list
              </Link>
            </div>
            <p className="-mt-2 text-sm text-gray-400">
              Fixing a leak, repainting a room, or renovating — no account needed to get quotes.
            </p>

            <ZipSearchForm />

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-400 lg:justify-start">
              {trustPoints.map((point) => (
                <span key={point} className="flex items-center gap-1.5">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-brand-400">
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {point}
                </span>
              ))}
            </div>
          </div>

          {/* Floating product visual */}
          <div aria-hidden className="relative hidden h-[420px] w-full flex-shrink-0 lg:block lg:w-[380px]">
            <div className="hero-float-b absolute left-0 top-6 w-56 rounded-2xl border border-gray-800 bg-gray-900 p-4 shadow-2xl">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">Now posting</p>
              <div className="hero-word-stack relative h-6 overflow-hidden">
                {['Roof repair', 'Water heater', 'Electrical panel', 'Drywall patch'].map((word) => (
                  <span
                    key={word}
                    className="hero-word-cycle absolute inset-0 font-display text-base font-semibold text-white"
                  >
                    {word}
                  </span>
                ))}
              </div>
            </div>

            <div className="hero-float-a absolute bottom-0 right-0 flex w-80 flex-col gap-3.5 rounded-[20px] bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-brand-800">
                  New quote
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-gray-600">
                  <svg viewBox="0 0 20 20" fill="#f0b429" className="h-3 w-3">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.957a1 1 0 00.95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.368 2.448a1 1 0 00-.363 1.118l1.287 3.957c.299.921-.755 1.688-1.54 1.118l-3.367-2.448a1 1 0 00-1.175 0l-3.367 2.448c-.784.57-1.838-.197-1.539-1.118l1.286-3.957a1 1 0 00-.363-1.118L2.063 9.384c-.783-.57-.38-1.81.588-1.81h4.163a1 1 0 00.95-.69l1.285-3.957z" />
                  </svg>
                  4.9
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gray-950 font-display text-sm font-bold text-brand-400">
                  C
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-gray-900">Carolina Plumbing Co.</p>
                  <p className="text-xs text-gray-500">Responded in 14 min</p>
                </div>
              </div>

              <div className="h-px bg-gray-100" />

              <div className="flex items-baseline justify-between">
                <span className="font-display text-2xl font-bold text-gray-900">$175–$225</span>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  More info needed
                </span>
              </div>

              <p className="text-sm leading-snug text-gray-600">
                &ldquo;Can take a look tomorrow morning — need to see the unit to confirm the part before locking in
                price.&rdquo;
              </p>

              <span className="mt-0.5 rounded-lg bg-gray-950 px-3 py-2.5 text-center text-sm font-semibold text-white">
                Accept quote
              </span>
            </div>
          </div>
        </div>

        <div className="relative mx-auto max-w-2xl px-4 pb-20 lg:pb-28">
          <video
            controls
            playsInline
            preload="metadata"
            poster="/email-video-thumbnail-customer.jpg"
            className="w-full rounded-xl border border-gray-800"
          >
            <source src="/customer-explainer.mp4" type="video/mp4" />
          </video>
        </div>
      </section>

      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-10 text-center font-display text-3xl font-bold text-gray-900">How it works</h2>
          <div className="grid gap-10 sm:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className="flex flex-col items-center text-center sm:items-start sm:text-left">
                <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-gray-950 text-brand-400">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className="h-6 w-6">
                    {s.icon}
                  </svg>
                </span>
                <span className="mb-1 text-xs font-semibold uppercase tracking-wide text-brand-700">
                  Step {i + 1}
                </span>
                <h3 className="mb-1.5 font-display font-semibold text-gray-900">{s.title}</h3>
                <p className="text-sm text-gray-600">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-gray-200 bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="font-display text-3xl font-bold text-gray-900">Browse by service</h2>
            <Link href="/categories" className="whitespace-nowrap font-medium text-brand-600 hover:underline">
              View all services →
            </Link>
          </div>
          <CategoryGrid categories={popularCategories} />
        </div>
      </section>

      {!session && (
        <section className="border-t border-gray-200 px-4 py-16 text-center">
          <div className="mx-auto max-w-xl">
            <h2 className="mb-2 font-display text-3xl font-bold text-gray-900">Know someone who&apos;d be a good fit?</h2>
            <p className="mb-6 text-gray-600">
              Invite a real estate professional, a contractor, or a home inspector to join Repair Bee — no account
              needed to send one.
            </p>
            <Link
              href="/invite"
              className="inline-flex items-center justify-center rounded-full bg-gray-950 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-gray-800"
            >
              Invite someone to Repair Bee
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
