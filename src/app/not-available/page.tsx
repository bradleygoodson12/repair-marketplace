'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

function NotAvailableForm() {
  const zip = useSearchParams().get('zip') ?? '';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [cityLabel, setCityLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/market-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, zip, cityLabel }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === 'string' ? data.error : 'Could not send that — try again.');
        return;
      }

      setSent(true);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">
        {zip ? `Repair Bee isn't in ${zip} yet` : "We're not in your area yet"}
      </h1>
      <p className="mb-6 text-gray-600">
        We&apos;re currently live in the Charleston, SC area and growing from there. Tell us where you are, and
        we&apos;ll reach out the moment we launch near you.
      </p>

      <Card>
        <CardContent>
          {sent ? (
            <div className="flex flex-col gap-4">
              <p className="text-gray-900">
                <strong>Got it!</strong> We&apos;ll let you know when Repair Bee launches near you.
              </p>
              <Link href="/">
                <Button variant="outline">Back to home</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold text-gray-900">Want Repair Bee in your city?</h2>
              <div>
                <label htmlFor="market-name" className="mb-1 block text-sm font-medium text-gray-700">
                  Your name
                </label>
                <Input id="market-name" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="market-email" className="mb-1 block text-sm font-medium text-gray-700">
                  Email
                </label>
                <Input
                  id="market-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="market-phone" className="mb-1 block text-sm font-medium text-gray-700">
                  Phone (optional)
                </label>
                <Input id="market-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label htmlFor="market-city" className="mb-1 block text-sm font-medium text-gray-700">
                  City or area you&apos;d like to see us in
                </label>
                <Input
                  id="market-city"
                  placeholder="e.g. Greenville, SC"
                  value={cityLabel}
                  onChange={(e) => setCityLabel(e.target.value)}
                />
                {zip && <p className="mt-1 text-xs text-gray-500">Zip {zip} will be included automatically.</p>}
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" disabled={loading || !name.trim() || !email.trim()}>
                {loading ? 'Sending…' : 'Notify me'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="mt-6 text-sm text-gray-500">
        Already in the Charleston, SC area?{' '}
        <Link href="/categories" className="font-medium text-brand-600 hover:underline">
          Browse what&apos;s live there
        </Link>
        .
      </p>
    </div>
  );
}

export default function NotAvailablePage() {
  return (
    <Suspense>
      <NotAvailableForm />
    </Suspense>
  );
}
