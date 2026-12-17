'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

function RequestSubmittedContent() {
  const email = useSearchParams().get('email');

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-10">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-7 w-7">
              <path
                fillRule="evenodd"
                d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                clipRule="evenodd"
              />
            </svg>
          </span>
          <h1 className="text-2xl font-bold text-gray-900">Your request is in</h1>
          <p className="text-gray-600">
            We&apos;ve sent it to matching pros near you.{' '}
            {email ? (
              <>
                Check <strong>{email}</strong> for a link to set up your free account — that&apos;s where
                you&apos;ll see quotes as pros send them.
              </>
            ) : (
              <>Check your email for a link to set up your free account and see quotes as pros send them.</>
            )}
          </p>
          <Link href="/">
            <Button variant="outline" className="mt-2">
              Back to home
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export default function RequestSubmittedPage() {
  return (
    <Suspense>
      <RequestSubmittedContent />
    </Suspense>
  );
}
