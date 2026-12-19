'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { PhotoUploader } from '@/components/photo-uploader';
import { MultiFileUploader } from '@/components/multi-file-uploader';
import { PortfolioPhotoUploader, type PortfolioPhoto } from '@/components/portfolio-photo-uploader';
import { cn } from '@/lib/utils';

import { darkInput } from './dark-theme';

interface CategoryOption {
  id: string;
  name: string;
}

interface ProfileValues {
  businessName: string;
  bio: string;
  yearsExperience: number;
  hourlyRateCents: number | null;
  serviceZip: string;
  serviceRadiusMiles: number;
  categoryIds: string[];
  photoUrl: string | null;
  licenseNumber: string | null;
  isLicensed: boolean;
  isInsured: boolean;
  licenseDocumentUrls: string[];
  portfolioPhotos: PortfolioPhoto[];
  googleReviewUrl: string | null;
  googleRating: number | null;
  googleReviewCount: number | null;
}

export function ProProfileForm({
  categories,
  initialValues,
  fullCategoryIds = [],
  waitlistedCategoryIds = [],
  onSaved,
  dark = false,
}: {
  categories: CategoryOption[];
  initialValues?: ProfileValues;
  fullCategoryIds?: string[];
  waitlistedCategoryIds?: string[];
  onSaved?: () => void;
  // Set by dashboard/pro call sites only — this form is also used from the
  // (light-mode) admin "create pro profile" flow, so it defaults to its
  // original light styling and only switches to dark when asked.
  dark?: boolean;
}) {
  const router = useRouter();
  const [businessName, setBusinessName] = useState(initialValues?.businessName ?? '');
  const [bio, setBio] = useState(initialValues?.bio ?? '');
  const [yearsExperience, setYearsExperience] = useState(initialValues?.yearsExperience.toString() ?? '');
  const [hourlyRate, setHourlyRate] = useState(
    initialValues?.hourlyRateCents ? (initialValues.hourlyRateCents / 100).toString() : '',
  );
  const [serviceZip, setServiceZip] = useState(initialValues?.serviceZip ?? '');
  const [serviceRadiusMiles, setServiceRadiusMiles] = useState(initialValues?.serviceRadiusMiles.toString() ?? '15');
  const [categoryIds, setCategoryIds] = useState<string[]>(initialValues?.categoryIds ?? []);
  const [photoUrls, setPhotoUrls] = useState<string[]>(initialValues?.photoUrl ? [initialValues.photoUrl] : []);
  const [licenseNumber, setLicenseNumber] = useState(initialValues?.licenseNumber ?? '');
  const [isLicensed, setIsLicensed] = useState(initialValues?.isLicensed ?? false);
  const [isInsured, setIsInsured] = useState(initialValues?.isInsured ?? false);
  const [licenseDocumentUrls, setLicenseDocumentUrls] = useState<string[]>(initialValues?.licenseDocumentUrls ?? []);
  const [portfolioPhotos, setPortfolioPhotos] = useState<PortfolioPhoto[]>(initialValues?.portfolioPhotos ?? []);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(initialValues?.googleReviewUrl ?? '');
  const [googleRating, setGoogleRating] = useState(initialValues?.googleRating?.toString() ?? '');
  const [googleReviewCount, setGoogleReviewCount] = useState(initialValues?.googleReviewCount?.toString() ?? '');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [joinedWaitlistIds, setJoinedWaitlistIds] = useState<string[]>(waitlistedCategoryIds);
  const [joiningWaitlistId, setJoiningWaitlistId] = useState<string | null>(null);

  const labelClass = cn('mb-1 block text-sm font-medium', dark ? 'text-gray-300' : 'text-gray-700');
  const mutedTextClass = dark ? 'text-gray-400' : 'text-gray-500';
  const smallMutedClass = cn('text-xs font-medium', mutedTextClass);
  const checkboxLabelClass = cn('flex items-center gap-2 text-sm', dark ? 'text-gray-300' : 'text-gray-700');
  const checkboxClass = cn('h-4 w-4 rounded', dark ? 'border-gray-600 bg-gray-950' : 'border-gray-300');
  const inputClass = dark ? darkInput : undefined;

  function toggleCategory(id: string) {
    if (fullCategoryIds.includes(id) && !categoryIds.includes(id)) return;
    setCategoryIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  }

  async function handleJoinWaitlist(categoryId: string) {
    setJoiningWaitlistId(categoryId);
    setError(null);
    const res = await fetch('/api/pro-profile/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoryId }),
    });
    setJoiningWaitlistId(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(typeof data.error === 'string' ? data.error : 'Could not join waitlist.');
      return;
    }
    setJoinedWaitlistIds((prev) => [...prev, categoryId]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    const res = await fetch('/api/pro-profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName,
        bio,
        yearsExperience: parseInt(yearsExperience || '0', 10),
        hourlyRateCents: hourlyRate ? Math.round(parseFloat(hourlyRate) * 100) : null,
        serviceZip,
        serviceRadiusMiles: parseInt(serviceRadiusMiles || '15', 10),
        categoryIds,
        photoUrl: photoUrls[0] ?? null,
        licenseNumber: licenseNumber.trim() || null,
        isLicensed,
        isInsured,
        licenseDocumentUrls,
        portfolioPhotos,
        googleReviewUrl: googleReviewUrl.trim() || null,
        googleRating: googleRating ? parseFloat(googleRating) : null,
        googleReviewCount: googleReviewCount ? parseInt(googleReviewCount, 10) : null,
      }),
    });

    setLoading(false);

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(typeof data.error === 'string' ? data.error : 'Could not save profile.');
      return;
    }

    router.refresh();
    if (data.waitlistedCategoryNames?.length > 0) {
      setNotice(
        `${data.waitlistedCategoryNames.join(', ')} ${data.waitlistedCategoryNames.length === 1 ? 'was' : 'were'} full, so you've been added to the waitlist instead — we'll email you when a spot opens up.`,
      );
      return;
    }
    onSaved?.();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div id="profile-photo" className="scroll-mt-20">
        <span className={labelClass}>Business photo (optional)</span>
        <PhotoUploader value={photoUrls} onChange={setPhotoUrls} max={1} dark={dark} />
      </div>
      <div>
        <label htmlFor="pro-business-name" className={labelClass}>
          Business name
        </label>
        <Input
          id="pro-business-name"
          required
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="pro-bio" className={labelClass}>
          Bio
        </label>
        <Textarea id="pro-bio" required rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pro-years-experience" className={labelClass}>
            Years experience
          </label>
          <Input
            id="pro-years-experience"
            type="number"
            min="0"
            required
            value={yearsExperience}
            onChange={(e) => setYearsExperience(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="pro-hourly-rate" className={labelClass}>
            Hourly rate ($)
          </label>
          <Input
            id="pro-hourly-rate"
            type="number"
            min="0"
            value={hourlyRate}
            onChange={(e) => setHourlyRate(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pro-service-zip" className={labelClass}>
            Service zip code
          </label>
          <Input
            id="pro-service-zip"
            required
            value={serviceZip}
            onChange={(e) => setServiceZip(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="pro-service-radius" className={labelClass}>
            Service radius (miles)
          </label>
          <Input
            id="pro-service-radius"
            type="number"
            min="1"
            required
            value={serviceRadiusMiles}
            onChange={(e) => setServiceRadiusMiles(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className={cn('block text-sm font-medium', dark ? 'text-gray-300' : 'text-gray-700')}>
            Service categories
          </span>
          <span className={smallMutedClass}>{categoryIds.length} selected</span>
        </div>
        <p className={cn('mb-2 text-xs', mutedTextClass)}>
          Select every category you're qualified and legally able to perform — not just your main trade. Leads are
          matched by category, so a fuller list means more matching leads. Only select a category if you can legally
          and safely do that work in your state (some, like electrical or HVAC, typically require a license — check
          your own state's rules).
        </p>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const selected = categoryIds.includes(c.id);
            const isFull = fullCategoryIds.includes(c.id) && !selected;
            const isWaitlisted = joinedWaitlistIds.includes(c.id);

            if (isFull) {
              return (
                <span
                  key={c.id}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm',
                    dark ? 'border-gray-700 bg-gray-800 text-gray-400' : 'border-gray-200 bg-gray-50 text-gray-500',
                  )}
                >
                  {c.name} · Full
                  {isWaitlisted ? (
                    <span className={cn('font-medium', mutedTextClass)}>On waitlist</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJoinWaitlist(c.id)}
                      disabled={joiningWaitlistId === c.id}
                      className={cn(
                        'font-medium hover:underline disabled:opacity-50',
                        dark ? 'text-brand-400' : 'text-brand-600',
                      )}
                    >
                      {joiningWaitlistId === c.id ? 'Joining…' : 'Join waitlist'}
                    </button>
                  )}
                </span>
              );
            }

            return (
              <button
                type="button"
                key={c.id}
                onClick={() => toggleCategory(c.id)}
                className={cn(
                  'rounded-full border px-3 py-1 text-sm',
                  selected
                    ? dark
                      ? 'border-brand-400 bg-brand-400/10 text-brand-300'
                      : 'border-brand-500 bg-brand-50 text-brand-700'
                    : dark
                      ? 'border-gray-700 text-gray-400'
                      : 'border-gray-300 text-gray-600',
                )}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      </div>
      <div id="license-insurance" className={cn('scroll-mt-20 rounded-lg border p-4', dark ? 'border-gray-800' : 'border-gray-200')}>
        <span className={labelClass}>License &amp; insurance</span>
        <p className={cn('mb-3 text-xs', mutedTextClass)}>
          Many trades (plumbing, electrical, HVAC, etc.) require a state license — requirements vary by state, so
          check your own state's rules. These are self-reported and shown on your public profile; Repair Bee
          doesn't verify them.
        </p>
        <div className="flex flex-col gap-2">
          <label className={checkboxLabelClass}>
            <input
              type="checkbox"
              checked={isLicensed}
              onChange={(e) => setIsLicensed(e.target.checked)}
              className={checkboxClass}
            />
            I am licensed for the trades I offer
          </label>
          <label className={checkboxLabelClass}>
            <input
              type="checkbox"
              checked={isInsured}
              onChange={(e) => setIsInsured(e.target.checked)}
              className={checkboxClass}
            />
            I carry general liability insurance
          </label>
        </div>
        <div className="mt-3">
          <label htmlFor="pro-license-number" className={labelClass}>
            License number (optional)
          </label>
          <Input
            id="pro-license-number"
            placeholder="e.g. SC-HVAC-10234"
            value={licenseNumber}
            onChange={(e) => setLicenseNumber(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="mt-3">
          <span className={labelClass}>Supporting documents (optional)</span>
          <p className={cn('mb-2 text-xs', mutedTextClass)}>
            License copy, certificate of insurance, etc. — for our team to spot-check, never shown publicly.
          </p>
          <MultiFileUploader value={licenseDocumentUrls} onChange={setLicenseDocumentUrls} max={5} dark={dark} />
        </div>
      </div>
      <div id="portfolio-photos" className="scroll-mt-20">
        <span className={labelClass}>Portfolio photos (optional)</span>
        <p className={cn('mb-2 text-xs', mutedTextClass)}>
          {initialValues
            ? 'Show customers examples of your past work.'
            : 'Pros who add a few photos of past jobs get noticed and chosen more often — add some now to start strong.'}
        </p>
        <PortfolioPhotoUploader value={portfolioPhotos} onChange={setPortfolioPhotos} max={12} dark={dark} />
      </div>
      <div id="google-reviews" className={cn('scroll-mt-20 rounded-lg border p-4', dark ? 'border-gray-800' : 'border-gray-200')}>
        <span className={labelClass}>Google reviews (optional)</span>
        <p className={cn('mb-3 text-xs', mutedTextClass)}>
          Show your Google rating as a badge on your public profile, linking out to your real listing. This is
          self-reported — look up your current rating and review count on Google and enter them here; Repair Bee
          doesn&apos;t verify or update it automatically, so keep it current yourself.
        </p>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="pro-google-url" className={labelClass}>
              Google Business Profile / Maps link
            </label>
            <Input
              id="pro-google-url"
              type="url"
              placeholder="https://g.page/r/..."
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pro-google-rating" className={labelClass}>
                Rating (out of 5)
              </label>
              <Input
                id="pro-google-rating"
                type="number"
                min="0"
                max="5"
                step="0.1"
                placeholder="4.9"
                value={googleRating}
                onChange={(e) => setGoogleRating(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="pro-google-review-count" className={labelClass}>
                Number of reviews
              </label>
              <Input
                id="pro-google-review-count"
                type="number"
                min="0"
                step="1"
                placeholder="127"
                value={googleReviewCount}
                onChange={(e) => setGoogleReviewCount(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </div>
      {notice && <p className={cn('text-sm', dark ? 'text-amber-300' : 'text-amber-700')}>{notice}</p>}
      {error && <p className={cn('text-sm', dark ? 'text-red-400' : 'text-red-600')}>{error}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? 'Saving…' : initialValues ? 'Save changes' : 'Save profile'}
      </Button>
    </form>
  );
}
