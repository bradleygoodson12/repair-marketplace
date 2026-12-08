'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DocumentUploader } from '@/components/document-uploader';
import { Input } from '@/components/ui/input';
import { MultiFileUploader } from '@/components/multi-file-uploader';

export function UploadRepairDocumentForm() {
  const router = useRouter();
  const [primaryContactName, setPrimaryContactName] = useState('');
  const [primaryContactEmail, setPrimaryContactEmail] = useState('');
  const [primaryContactPhone, setPrimaryContactPhone] = useState('');
  const [file, setFile] = useState<{ url: string; filename: string } | null>(null);
  const [supportingDocumentUrls, setSupportingDocumentUrls] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyze() {
    if (!file) return;
    if (!primaryContactName.trim() || !primaryContactEmail.trim() || !primaryContactPhone.trim()) {
      setError('Fill in the contact’s name, email, and phone before analyzing.');
      return;
    }
    setAnalyzing(true);
    setError(null);

    try {
      const res = await fetch('/api/inspector/repair-documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primaryContactName,
          primaryContactEmail,
          primaryContactPhone,
          fileUrl: file.url,
          filename: file.filename,
          supportingDocumentUrls,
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
      router.push(`/dashboard/inspector/upload/${data.id}`);
    } catch (e) {
      setError(
        e instanceof Error && e.name === 'TimeoutError'
          ? 'Could not reach the server in time. Try again.'
          : 'Could not reach the server. Check your connection and try again.',
      );
      setAnalyzing(false);
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-6">
        <div>
          <h2 className="mb-2 font-semibold text-gray-900">1. Who should receive the quotes?</h2>
          <p className="mb-3 text-sm text-gray-500">
            The real estate agent or the buyer — whoever should manage this. They&apos;ll get a Repair Bee account
            and every quote notification. You won&apos;t receive quotes yourself; you can add a second contact (the
            other party) to be cc&apos;d on the next page.
          </p>
          <div className="flex flex-col gap-3">
            <div>
              <label htmlFor="inspector-contact-name" className="mb-1 block text-sm font-medium text-gray-700">
                Name
              </label>
              <Input
                id="inspector-contact-name"
                required
                value={primaryContactName}
                onChange={(e) => setPrimaryContactName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inspector-contact-email" className="mb-1 block text-sm font-medium text-gray-700">
                  Email
                </label>
                <Input
                  id="inspector-contact-email"
                  type="email"
                  required
                  value={primaryContactEmail}
                  onChange={(e) => setPrimaryContactEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="inspector-contact-phone" className="mb-1 block text-sm font-medium text-gray-700">
                  Phone
                </label>
                <Input
                  id="inspector-contact-phone"
                  type="tel"
                  required
                  value={primaryContactPhone}
                  onChange={(e) => setPrimaryContactPhone(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        <div>
          <h2 className="mb-2 font-semibold text-gray-900">2. Upload the inspection report</h2>
          <p className="mb-3 text-sm text-gray-500">The document we&apos;ll analyze to pull out each repair item.</p>
          <DocumentUploader onUploaded={setFile} />
        </div>

        <div>
          <h2 className="mb-2 font-semibold text-gray-900">3. Anything else to attach? (optional)</h2>
          <p className="mb-3 text-sm text-gray-500">
            The document above is already shared with pros in full — only add files here if you have separate ones,
            like extra photos or a second report.
          </p>
          <MultiFileUploader value={supportingDocumentUrls} onChange={setSupportingDocumentUrls} />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button size="lg" disabled={!file || analyzing} onClick={handleAnalyze}>
          {analyzing ? 'Starting…' : '4. Analyze report'}
        </Button>
      </CardContent>
    </Card>
  );
}
