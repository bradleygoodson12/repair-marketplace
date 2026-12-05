'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

const REFERRAL_COOKIE_NAME = 'rb_ref';
const REFERRAL_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

// Drops a short-lived attribution cookie when a pro arrives via someone
// else's referral link (/pro/signup?ref=<proProfileId>) — read back,
// server-side, by api/pro-profile's first-ever-profile-creation branch to
// credit the referrer once this new pro is verified. Renders nothing.
export function ReferralCapture() {
  const searchParams = useSearchParams();
  const ref = searchParams.get('ref');

  useEffect(() => {
    if (!ref) return;
    document.cookie = `${REFERRAL_COOKIE_NAME}=${encodeURIComponent(ref)}; path=/; max-age=${REFERRAL_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  }, [ref]);

  return null;
}
