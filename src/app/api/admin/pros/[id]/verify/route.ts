import { after, NextResponse } from 'next/server';
import { z } from 'zod';

import { getAdminSession } from '@/lib/admin';
import { reportAdminError } from '@/lib/admin-alerts';
import { offerNextWaitlistSpot, reconcileCapacityAfterActivation } from '@/lib/capacity';
import { sendProVerifiedEmail, sendReferralRewardEmail } from '@/lib/email';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';
import { QUOTE_PRICE_CENTS, REFERRAL_REWARD_CENTS } from '@/lib/pricing';
import { stripe } from '@/lib/stripe';
import { getOrCreateStripeCustomerId } from '@/lib/stripe-customer';

const schema = z.object({ verified: z.boolean() });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });

  const { id } = await params;
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.proProfile.findUnique({ where: { id }, include: { user: true, categories: true } });
  if (!existing) return NextResponse.json({ error: 'Pro not found.' }, { status: 404 });

  await prisma.proProfile.update({ where: { id }, data: { verified: parsed.data.verified } });

  if (parsed.data.verified && !existing.verified) {
    after(() => sendProVerifiedEmail({ to: existing.user.email, businessName: existing.businessName }));
    after(() =>
      notify({
        userId: existing.userId,
        type: 'PRO_VERIFIED',
        title: 'Your profile has been verified',
        url: '/dashboard/pro',
      }),
    );

    // Unverified pros don't count against the capacity cap, so several can
    // pile into the same full category while pending review. The moment
    // this one actually becomes verified (and so actually occupies a slot),
    // re-check each category they hold and bump any now-over-cap one back
    // to the waitlist instead of letting the cap silently blow past 5.
    if (existing.serviceCity && existing.serviceState && existing.categories.length > 0) {
      const { serviceCity, serviceState } = existing;
      after(() =>
        reconcileCapacityAfterActivation(
          existing.id,
          serviceCity,
          serviceState,
          existing.categories.map((c) => c.categoryId),
        ),
      );
    }

    // Referral reward: granted once, the first time the *referred* pro is
    // verified — guarded by referralRewardGrantedAt on their own row so
    // toggling verified off and back on never pays out twice. An active
    // subscriber referrer gets a Stripe balance credit (applies to their
    // next invoice, i.e. a free month); anyone else gets spendable quote
    // credits instead (see api/requests/[id]/quotes/route.ts).
    if (existing.referredByProProfileId && !existing.referralRewardGrantedAt) {
      const referrer = await prisma.proProfile.findUnique({
        where: { id: existing.referredByProProfileId },
        include: { user: true },
      });
      if (referrer) {
        try {
          let rewardDescription: string;
          if (referrer.subscriptionStatus === 'ACTIVE') {
            const stripeCustomerId = await getOrCreateStripeCustomerId(referrer, referrer.user.email);
            await stripe.customers.createBalanceTransaction(stripeCustomerId, {
              amount: -REFERRAL_REWARD_CENTS,
              currency: 'usd',
              description: `Referral reward for referring ${existing.businessName}`,
            });
            rewardDescription = `you got a free month ($${(REFERRAL_REWARD_CENTS / 100).toFixed(2)} off) applied to your next subscription invoice`;
          } else {
            await prisma.proProfile.update({
              where: { id: referrer.id },
              data: { quoteCreditCents: { increment: REFERRAL_REWARD_CENTS } },
            });
            rewardDescription = `you earned $${(REFERRAL_REWARD_CENTS / 100).toFixed(2)} in quote credits — applied automatically to your next ${Math.floor(REFERRAL_REWARD_CENTS / QUOTE_PRICE_CENTS)} quotes instead of the usual per-quote fee`;
          }

          // Marked on the referred pro's row (not the referrer's) — this is
          // what the guard above checks, and it's a one-to-one fact about
          // this specific referral regardless of how many others the
          // referrer has sent.
          await prisma.proProfile.update({
            where: { id: existing.id },
            data: { referralRewardGrantedAt: new Date() },
          });

          after(() =>
            sendReferralRewardEmail({
              to: referrer.user.email,
              referredBusinessName: existing.businessName,
              rewardDescription,
            }),
          );
          after(() =>
            notify({
              userId: referrer.userId,
              type: 'REFERRAL_REWARD_GRANTED',
              title: `Referral reward earned — ${existing.businessName} is verified`,
              url: '/dashboard/pro',
            }),
          );
        } catch (error) {
          // Deliberately NOT marked referralRewardGrantedAt — leaving it
          // null means re-toggling this pro's verification will retry the
          // grant instead of silently losing it.
          after(() =>
            reportAdminError('admin/pros/verify:referral-reward', error, {
              referredProProfileId: existing.id,
              referrerProProfileId: referrer.id,
            }),
          );
        }
      }
    }
  }

  // Losing verification vacates every category slot this pro held — offer
  // each one to its waitlist, if any.
  if (!parsed.data.verified && existing.verified && existing.serviceCity && existing.serviceState) {
    const { serviceCity, serviceState } = existing;
    after(() =>
      Promise.all(existing.categories.map((c) => offerNextWaitlistSpot(c.categoryId, serviceCity, serviceState))),
    );
  }

  return NextResponse.json({ ok: true });
}
