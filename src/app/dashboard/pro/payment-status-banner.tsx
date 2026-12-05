'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

const MESSAGES: Record<string, { tone: 'success' | 'neutral'; text: string }> = {
  paid: { tone: 'success', text: 'Payment received — your quote has been sent to the customer.' },
  payment_cancelled: { tone: 'neutral', text: 'Payment was cancelled — your quote is saved but not yet sent.' },
};
const SUBSCRIPTION_MESSAGES: Record<string, { tone: 'success' | 'neutral'; text: string }> = {
  success: { tone: 'success', text: "You're subscribed — quoting is now unlimited with no per-quote fee." },
  cancelled: { tone: 'neutral', text: 'Subscription checkout was cancelled.' },
};

export function PaymentStatusBanner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [shown, setShown] = useState<{ tone: 'success' | 'neutral'; text: string } | null>(null);

  useEffect(() => {
    const quote = searchParams.get('quote');
    const subscription = searchParams.get('subscription');
    const message = (quote && MESSAGES[quote]) || (subscription && SUBSCRIPTION_MESSAGES[subscription]) || null;
    if (message) {
      setShown(message);
      router.replace('/dashboard/pro', { scroll: false });
    }
    // Only read the URL once on mount — router.replace above clears it immediately after.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!shown) return null;

  return (
    <div
      className={`mb-4 rounded-lg border px-4 py-3 text-sm ${
        shown.tone === 'success'
          ? 'border-green-400/30 bg-green-400/10 text-green-300'
          : 'border-gray-800 bg-gray-900 text-gray-300'
      }`}
    >
      {shown.text}
    </div>
  );
}
