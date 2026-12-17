'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DocumentUploader } from '@/components/document-uploader';
import { MultiFileUploader } from '@/components/multi-file-uploader';

export function UploadRepairDocumentForm({
  inspectorRef,
  isGuest = false,
}: {
  inspectorRef?: string | null;
  isGuest?: boolean;
}) {
  const router = useRouter();
  const [guestStarted, setGuestStarted] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestStarting, setGuestStarting] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [file, setFile] = useState<{ url: string; filename: string } | null>(null);
  const [supportingDocumentUrls, setSupportingDocumentUrls] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGuestStart(e: React.FormEvent) {
    e.preventDefault();
    setGuestStarting(true);
    setGuestError(null);

    try {
      const res = await fetch('/api/guest-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: guestName, email: guestEmail, phone: guestPhone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGuestError(typeof data.error === 'string' ? data.error : 'Could not start your account.');
        return;
      }
      setGuestStarted(true);
    } catch {
      setGuestError('Could not reach the server. Check your connection and try again.');
    } finally {
      setGuestStarting(false);
    }
  }

  async function handleAnalyze() {
    if (!file) return;
    setAnalyzing(true);
    setError(null);

    try {
      const res = await fetch('/api/repair-documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileUrl: file.url,
          filename: file.filename,
          supportingDocumentUrls,
          inspectorRef,
        }),
        signal: AbortSignal.timeout(15_000),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === 'string' ? data.error : 'Could not start analyzing that document.');
        setAnalyzing(false);
        return;
      }

      const data = await res.json();
      router.push(`/request/upload/${data.id}`);
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'TimeoutError'
          ? 'Could not reach the server in time. Try again.'
          : 'Could not reach the server. Check your connection and try again.',
      );
      setAnalyzing(false);
    }
  }

  if (isGuest && !guestStarted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <h1 className="mb-2 text-2xl font-bold text-gray-900">Upload a repair list</h1>
        <p className="mb-6 text-gray-600">
          Have an inspection report or repair addendum with multiple items? Upload it and we&apos;ll pull out each
          repair and match it to the right type of pro.
        </p>
        <Card>
          <CardContent>
            <form onSubmit={handleGuestStart} className="flex flex-col gap-4">
              <h2 className="font-semibold text-gray-900">Let&apos;s start with your info</h2>
              <p className="-mt-2 text-sm text-gray-500">
                No account needed — we&apos;ll set one up for you so you can see quotes as pros send them.
              </p>
              <div>
                <label htmlFor="guest-upload-name" className="mb-1 block text-sm font-medium text-gray-700">
                  Your name
                </label>
                <Input id="guest-upload-name" required value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="guest-upload-email" className="mb-1 block text-sm font-medium text-gray-700">
                  Your email
                </label>
                <Input
                  id="guest-upload-email"
                  type="email"
                  required
                  placeholder="So we can send you your quotes"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="guest-upload-phone" className="mb-1 block text-sm font-medium text-gray-700">
                  Your phone number
                </label>
                <Input
                  id="guest-upload-phone"
                  type="tel"
                  required
                  placeholder="For the pro to reach you once they're hired"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                />
              </div>
              {guestError && <p className="text-sm text-red-600">{guestError}</p>}
              <Button type="submit" size="lg" disabled={guestStarting}>
                {guestStarting ? 'Starting…' : 'Continue'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">Upload a repair list</h1>
      <p className="mb-6 text-gray-600">
        Have an inspection report or repair addendum with multiple items? Upload it and we&apos;ll pull out each
        repair and match it to the right type of pro. Attach the full report too, so pros can see the original
        source — no AI guesswork on photos.
      </p>
      <Card>
        <CardContent className="flex flex-col gap-6">
          <div>
            <h2 className="mb-2 font-semibold text-gray-900">1. Upload a repair list</h2>
            <p className="mb-3 text-sm text-gray-500">The document we&apos;ll analyze to pull out each repair item.</p>
            <DocumentUploader onUploaded={setFile} />
          </div>

          <div>
            <h2 className="mb-2 font-semibold text-gray-900">2. Anything else to attach? (optional)</h2>
            <p className="mb-3 text-sm text-gray-500">
              The document above is already shared with pros in full — only add files here if you have separate
              ones, like extra photos or a second report.
            </p>
            <MultiFileUploader value={supportingDocumentUrls} onChange={setSupportingDocumentUrls} />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button size="lg" disabled={!file || analyzing} onClick={handleAnalyze}>
            {analyzing ? 'Starting…' : '3. Analyze list'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
