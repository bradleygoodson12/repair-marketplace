'use client';

import { useState } from 'react';

import { cn } from '@/lib/utils';

export interface PortfolioPhoto {
  url: string;
  caption: string;
}

interface PortfolioPhotoUploaderProps {
  value: PortfolioPhoto[];
  onChange: (photos: PortfolioPhoto[]) => void;
  max?: number;
  // Set by dark-themed call sites (currently just the pro dashboard) — this
  // component is also used from light-mode flows, so it defaults to its
  // original light styling.
  dark?: boolean;
}

export function PortfolioPhotoUploader({ value, onChange, max: MAX_PHOTOS = 12, dark = false }: PortfolioPhotoUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);

    const remaining = MAX_PHOTOS - value.length;
    const toUpload = Array.from(files).slice(0, Math.max(remaining, 0));
    if (toUpload.length === 0) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`);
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
          if (!res.ok) throw new Error(data.error || 'Could not upload photo.');
          return { url: data.url as string, caption: '' };
        }),
      );
      onChange([...value, ...uploaded]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload photo.');
    } finally {
      setUploading(false);
    }
  }

  function updateCaption(url: string, caption: string) {
    onChange(value.map((p) => (p.url === url ? { ...p, caption } : p)));
  }

  function remove(url: string) {
    onChange(value.filter((p) => p.url !== url));
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {value.map((photo) => (
          <div
            key={photo.url}
            className={cn('overflow-hidden rounded-lg border', dark ? 'border-gray-800' : 'border-gray-200')}
          >
            <div className="group relative aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => remove(photo.url)}
                className="absolute right-1 top-1 rounded-full bg-black/60 px-1.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100"
                aria-label="Remove photo"
              >
                ×
              </button>
            </div>
            <input
              type="text"
              value={photo.caption}
              onChange={(e) => updateCaption(photo.url, e.target.value)}
              placeholder="Add a caption (optional)"
              maxLength={140}
              className={cn(
                'w-full border-0 border-t px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-brand-500',
                dark ? 'border-gray-800 bg-gray-950 text-gray-100 placeholder:text-gray-500' : 'border-gray-200 text-gray-700',
              )}
            />
          </div>
        ))}
        {value.length < MAX_PHOTOS && (
          <label
            className={cn(
              'flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed text-xs hover:border-brand-500',
              dark ? 'border-gray-700 text-gray-400 hover:text-brand-400' : 'border-gray-300 text-gray-500 hover:text-brand-600',
            )}
          >
            {uploading ? 'Uploading…' : '+ Add photo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              capture="environment"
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
        {value.length}/{MAX_PHOTOS} photos added, 4MB each.
      </p>
    </div>
  );
}
