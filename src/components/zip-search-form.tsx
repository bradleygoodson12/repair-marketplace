'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';

export function ZipSearchForm() {
  const router = useRouter();
  const [zip, setZip] = useState('');
  const inputId = useId();

  return (
    <form
      className="flex w-full max-w-md items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.045] py-1.5 pl-5 pr-1.5 focus-within:border-white/25"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(zip ? `/categories?zip=${encodeURIComponent(zip)}` : '/categories');
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        className="h-4 w-4 flex-shrink-0 text-gray-400"
      >
        <circle cx="11" cy="11" r="7" />
        <path strokeLinecap="round" d="m21 21-4.35-4.35" />
      </svg>
      <label htmlFor={inputId} className="sr-only">
        Zip code
      </label>
      <input
        id={inputId}
        type="text"
        inputMode="numeric"
        placeholder="Enter your zip to browse pros"
        value={zip}
        onChange={(e) => setZip(e.target.value)}
        className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-gray-400 focus:outline-none"
      />
      <button
        type="submit"
        className="flex-shrink-0 rounded-full bg-brand-500 px-4 py-2.5 text-sm font-bold text-gray-950 transition-colors hover:bg-brand-400"
      >
        Go
      </button>
    </form>
  );
}
