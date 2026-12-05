import { after } from 'next/server';

import { reportAdminError } from '@/lib/admin-alerts';
import { sendReferralRewardEmail } from '@/lib/email';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';
import { QUOTE_PRICE_CENTS, REFERRAL_REWARD_CENTS } from '@/lib/pricing';
import { stripe } from '@/lib/stripe';
import { getOrCreateStripeCustomerId } from '@/lib/stripe-customer';

/**
 * Grants the referral reward the first time a referred pro becomes verified
 * — called from both places that can make that happen: an admin flipping
 * `verified` (api/admin/pros/[id]/verify) and a pro auto-approved instantly
 * at profile creation because every category they picked is auto-approvable
 * (api/pro-profile). Guarded by `referralRewardGrantedAt` on the referred
 * pro's own row, so calling this twice for the same referral (e.g. an admin
 * toggling verified off then back on) never pays out twice.
 *
 * An active subscriber referrer gets a Stripe balance credit (applied to
 * their next invoice, i.e. a free month); anyone else gets spendable quote
 * credits instead (see api/requests/[id]/quotes/route.ts). A failed Stripe
 * call is caught and reported to admins rather than silently losing the
 * reward or throwing — callers should await this, but a failure here must
 * never block or roll back the verification action itself.
 */
export async function grantReferralRewardIfNeeded(referredPro: {
  id: string;
  businessName: string;
  referredByProProfileId: string | null;
  referralRewardGrantedAt: Date | null;
}): Promise<void> {
  if (!referredPro.referredByProProfileId || referredPro.referralRewardGrantedAt) return;

  const referrer = await prisma.proProfile.findUnique({
    where: { id: referredPro.referredByProProfileId },
    include: { user: true },
  });
  if (!referrer) return;

  try {
    let rewardDescription: string;
    if (referrer.subscriptionStatus === 'ACTIVE') {
      const stripeCustomerId = await getOrCreateStripeCustomerId(referrer, referrer.user.email);
      await stripe.customers.createBalanceTransaction(stripeCustomerId, {
        amount: -REFERRAL_REWARD_CENTS,
        currency: 'usd',
        description: `Referral reward for referring ${referredPro.businessName}`,
      });
      rewardDescription = `you got a free month ($${(REFERRAL_REWARD_CENTS / 100).toFixed(2)} off) applied to your next subscription invoice`;
    } else {
      await prisma.proProfile.update({
        where: { id: referrer.id },
        data: { quoteCreditCents: { increment: REFERRAL_REWARD_CENTS } },
      });
      rewardDescription = `you earned $${(REFERRAL_REWARD_CENTS / 100).toFixed(2)} in quote credits — applied automatically to your next ${Math.floor(REFERRAL_REWARD_CENTS / QUOTE_PRICE_CENTS)} quotes instead of the usual per-quote fee`;
    }

    // Marked on the referred pro's row (not the referrer's) — this is what
    // the guard above checks, and it's a one-to-one fact about this specific
    // referral regardless of how many others the referrer has sent.
    await prisma.proProfile.update({
      where: { id: referredPro.id },
      data: { referralRewardGrantedAt: new Date() },
    });

    after(() =>
      sendReferralRewardEmail({
        to: referrer.user.email,
        referredBusinessName: referredPro.businessName,
        rewardDescription,
      }),
    );
    after(() =>
      notify({
        userId: referrer.userId,
        type: 'REFERRAL_REWARD_GRANTED',
        title: `Referral reward earned — ${referredPro.businessName} is verified`,
        url: '/dashboard/pro',
      }),
    );
  } catch (error) {
    // Deliberately NOT marked referralRewardGrantedAt — leaving it null
    // means the next time this pro's verification is (re-)triggered, the
    // grant is retried instead of silently lost.
    after(() =>
      reportAdminError('referral-reward:grant', error, {
        referredProProfileId: referredPro.id,
        referrerProProfileId: referrer.id,
      }),
    );
  }
}
