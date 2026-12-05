'use client';

import { useState } from 'react';

import { Card, CardContent } from '@/components/ui/card';
import { cn, formatCents } from '@/lib/utils';

import { darkCard, darkHeading, darkMuted } from './dark-theme';

interface ReferredPro {
  businessName: string;
  verified: boolean;
  rewardGranted: boolean;
}

export function ReferralCard({
  referralUrl,
  quoteCreditCents,
  referrals,
}: {
  referralUrl: string;
  quoteCreditCents: number;
  referrals: ReferredPro[];
}) {
  const [copied, setCopied] = useState(false);
  const rewardedCount = referrals.filter((r) => r.rewardGranted).length;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can be unavailable (older browser, non-HTTPS, denied
      // permission) — the link is still right there to select manually.
    }
  }

  return (
    <Card className={darkCard}>
      <CardContent>
        <h2 className={cn('mb-1 font-semibold', darkHeading)}>Refer a pro, earn a reward</h2>
        <p className={cn('mb-3 text-sm', darkMuted)}>
          Share your link. The moment someone you refer gets verified, you get a free month if you're subscribed, or
          $20 in quote credits if you're not.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            aria-label="Your referral link"
            value={referralUrl}
            onFocus={(e) => e.target.select()}
            className="w-full rounded-lg border border-gray-700 bg-gray-950 px-3 py-2 text-sm text-gray-100"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="flex-shrink-0 rounded-lg border border-gray-700 bg-transparent px-4 py-2 text-sm font-semibold text-gray-100 hover:border-gray-500 hover:bg-white/5"
          >
            {copied ? 'Copied!' : 'Copy link'}
          </button>
        </div>
        {(quoteCreditCents > 0 || referrals.length > 0) && (
          <div className="mt-3 flex flex-col gap-1 text-sm">
            {quoteCreditCents > 0 && (
              <p className="font-medium text-brand-400">
                {formatCents(quoteCreditCents)} in quote credits available — applied automatically to your next quotes.
              </p>
            )}
            {referrals.length > 0 && (
              <p className={darkMuted}>
                {referrals.length} pro{referrals.length === 1 ? '' : 's'} referred · {rewardedCount} approved and
                rewarded
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
