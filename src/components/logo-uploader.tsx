'use client';

import { useState } from 'react';

interface LogoUploaderProps {
  value: string | null;
  onChange: (url: string | null) => void;
}

export function LogoUploader({ value, onChange }: LogoUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not upload logo.');
      onChange(data.url as string);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload logo.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        {value ? (
          <div className="group relative h-16 w-16 overflow-hidden rounded-lg border border-gray-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="Company logo" className="h-full w-full object-contain" />
            <button
              type="button"
              onClick={() => onChange(null)}
              className="absolute right-0.5 top-0.5 rounded-full bg-black/60 px-1.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100"
              aria-label="Remove logo"
            >
              ×
            </button>
          </div>
        ) : (
          <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 text-center text-[11px] leading-tight text-gray-500 hover:border-brand-500 hover:text-brand-600">
            {uploading ? 'Uploading…' : '+ Add logo'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={uploading}
              onChange={(e) => handleFile(e.target.files)}
            />
          </label>
        )}
        {value && (
          <label className="cursor-pointer text-sm font-medium text-brand-600 hover:underline">
            {uploading ? 'Uploading…' : 'Replace'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={uploading}
              onChange={(e) => handleFile(e.target.files)}
            />
          </label>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <p className="mt-2 text-xs text-gray-500">Shown on your referral page. Optional, 4MB max.</p>
    </div>
  );
}
