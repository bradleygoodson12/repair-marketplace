'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LogoUploader } from '@/components/logo-uploader';

export function InspectorProfileForm({
  initialCompanyName = '',
  initialContactName = '',
  initialContactPhone = '',
  initialLogoUrl = null,
}: {
  initialCompanyName?: string;
  initialContactName?: string;
  initialContactPhone?: string;
  initialLogoUrl?: string | null;
}) {
  const isFirstTimeSetup = !initialCompanyName;
  const [companyName, setCompanyName] = useState(initialCompanyName);
  const [contactName, setContactName] = useState(initialContactName);
  const [contactPhone, setContactPhone] = useState(initialContactPhone);
  const [logoUrl, setLogoUrl] = useState<string | null>(initialLogoUrl);
  const [clientConsentAcknowledged, setClientConsentAcknowledged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/inspector-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyName, contactName, contactPhone, logoUrl, clientConsentAcknowledged }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === 'string' ? data.error : 'Could not save your profile.');
        return;
      }

      // Full reload rather than router.refresh() for this one-time
      // setup-to-dashboard transition -- guarantees the next render reflects
      // the row we just created/updated instead of depending on a
      // background RSC refetch visibly completing.
      window.location.reload();
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="inspector-company-name" className="mb-1 block text-sm font-medium text-gray-700">
          Company name
        </label>
        <Input id="inspector-company-name" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
      </div>
      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">Company logo (optional)</span>
        <LogoUploader value={logoUrl} onChange={setLogoUrl} />
      </div>
      <div>
        <label htmlFor="inspector-contact-name" className="mb-1 block text-sm font-medium text-gray-700">
          Contact name (optional)
        </label>
        <Input id="inspector-contact-name" value={contactName} onChange={(e) => setContactName(e.target.value)} />
      </div>
      <div>
        <label htmlFor="inspector-contact-phone" className="mb-1 block text-sm font-medium text-gray-700">
          Phone (optional)
        </label>
        <Input id="inspector-contact-phone" type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
      </div>
      {isFirstTimeSetup && (
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            required
            checked={clientConsentAcknowledged}
            onChange={(e) => setClientConsentAcknowledged(e.target.checked)}
            className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300"
          />
          <span>
            I&apos;ll only share a client&apos;s inspection report or personal information through Repair Bee with
            that client&apos;s explicit consent, as required by Repair Bee&apos;s{' '}
            <a href="/terms" target="_blank" className="text-brand-700 underline">
              Terms of Service
            </a>
            .
          </span>
        </label>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button
        type="submit"
        disabled={loading || !companyName.trim() || (isFirstTimeSetup && !clientConsentAcknowledged)}
      >
        {loading ? 'Saving…' : 'Save and continue'}
      </Button>
    </form>
  );
}
