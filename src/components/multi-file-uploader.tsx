'use client';

import { useState } from 'react';

import { AttachmentThumb } from '@/components/attachment-thumb';
import { cn } from '@/lib/utils';

interface MultiFileUploaderProps {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
  // Hints mobile browsers to offer the camera directly — only makes sense
  // when this instance is mainly for snapping a new photo, not browsing to
  // an existing file (e.g. a report someone already has saved).
  preferCamera?: boolean;
  // Set by dark-themed call sites (currently just the pro dashboard) — this
  // component is also used from light-mode flows, so it defaults to its
  // original light styling.
  dark?: boolean;
}

const ACCEPTED_TYPES = 'application/pdf,image/jpeg,image/png,image/webp,image/gif';

export function MultiFileUploader({ value, onChange, max = 10, preferCamera = false, dark = false }: MultiFileUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);

    const remaining = max - value.length;
    const toUpload = Array.from(files).slice(0, Math.max(remaining, 0));
    if (toUpload.length === 0) {
      setError(`You can attach up to ${max} files.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded = await Promise.all(
        toUpload.map(async (file) => {
          const formData = new FormData();
          formData.append('file', file);
          const res = await fetch('/api/upload', { method: 'POST', body: formData });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || `Could not upload ${file.name}.`);
          return data.url as string;
        }),
      );
      onChange([...value, ...uploaded]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload file.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {value.map((url) => (
          <AttachmentThumb key={url} url={url} onRemove={() => onChange(value.filter((u) => u !== url))} />
        ))}
        {value.length < max && (
          <label
            className={cn(
              'flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-2 text-center text-xs hover:border-brand-500',
              dark ? 'border-gray-700 text-gray-400 hover:text-brand-400' : 'border-gray-300 text-gray-500 hover:text-brand-600',
            )}
          >
            {uploading ? 'Uploading…' : '+ Add file'}
            <input
              type="file"
              accept={ACCEPTED_TYPES}
              capture={preferCamera ? 'environment' : undefined}
              multiple
              className="hidden"
              disabled={uploading}
              onChange={(e) => handleFiles(e.target.files)}
            />
          </label>
        )}
      </div>
      {error && <p className={cn('mt-2 text-sm', dark ? 'text-red-400' : 'text-red-600')}>{error}</p>}
      <p className={cn('mt-2 text-xs', dark ? 'text-gray-400' : 'text-gray-500')}>
        PDFs or photos, up to {max} files, 4MB each.
      </p>
    </div>
  );
}
