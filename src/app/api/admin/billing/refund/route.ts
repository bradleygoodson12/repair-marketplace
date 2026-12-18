import { createHash } from 'crypto';

import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { getAdminSession } from '@/lib/admin';
import { sendRefundIssuedEmail } from '@/lib/email';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';
import { stripe } from '@/lib/stripe';

const schema = z.object({
  paymentIntentId: z.string().min(1),
  amountCents: z.number().int().positive(),
  note: z.string().trim().max(500).optional(),
});

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { paymentIntentId, amountCents, note } = parsed.data;

  // The only place a raw Stripe id supplied by the client actually moves
  // money, so this is the one check worth being paranoid about: confirm the
  // payment intent really belongs to a known pro's Stripe customer before
  // refunding anything, rather than trusting whatever id the request body
  // happens to carry.
  let paymentIntent;
  try {
    paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
  } catch {
    return NextResponse.json({ error: 'That payment could not be found on Stripe.' }, { status: 404 });
  }
  const customerId =
    typeof paymentIntent.customer === 'string' ? paymentIntent.customer : (paymentIntent.customer?.id ?? null);
  const pro = customerId
    ? await prisma.proProfile.findFirst({ where: { stripeCustomerId: customerId }, include: { user: true } })
    : null;
  if (!pro) {
    return NextResponse.json({ error: 'That payment is not linked to a known pro account.' }, { status: 404 });
  }

  // A double-click before the button disables, two admin tabs, or a retried
  // request after a slow/timed-out response could otherwise issue two real
  // refunds for the same action. Deriving the idempotency key from exactly
  // what this refund is (same payment, same amount, same note) means a
  // retry of that same action reuses Stripe's own cached result instead of
  // refunding twice, while a deliberately different later refund (different
  // amount and/or note) still goes through normally.
  const idempotencyKey = createHash('sha256')
    .update(`admin-refund:${paymentIntentId}:${amountCents}:${note ?? ''}`)
    .digest('hex');

  let refund;
  try {
    refund = await stripe.refunds.create(
      {
        payment_intent: paymentIntentId,
        amount: amountCents,
        metadata: {
          issuedByAdminId: session.user.id,
          issuedByAdminEmail: session.user.email ?? '',
          ...(note ? { note } : {}),
        },
      },
      { idempotencyKey },
    );
  } catch (error) {
    // Surfaced straight to the admin -- Stripe's own message already says
    // exactly what's wrong (already refunded, amount exceeds the charge,
    // card network declined the reversal, etc.), no need to translate it.
    const message = error instanceof Error ? error.message : 'Could not issue refund.';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  // The fee this payment intent was for, if any — set as payment_intent_data
  // metadata at checkout time (see quote-fee.ts/change-order-fee.ts)
  // specifically so a refund can find its way back here. Reverting the
  // paid-fee flag un-lives the quote/change order the same way it was
  // hidden before it was ever paid, so the system doesn't keep showing
  // something live that Repair Bee just gave the money back for.
  const kind = paymentIntent.metadata?.kind;
  let revertedLiveItem: 'quote' | 'change order' | null = null;
  if (kind === 'quote_fee' && paymentIntent.metadata?.quoteId) {
    const updated = await prisma.quote.updateMany({
      where: { id: paymentIntent.metadata.quoteId, quoteFeePaidAt: { not: null } },
      data: { quoteFeePaidAt: null },
    });
    if (updated.count > 0) revertedLiveItem = 'quote';
  } else if (kind === 'change_order_fee' && paymentIntent.metadata?.changeOrderId) {
    const updated = await prisma.changeOrder.updateMany({
      where: { id: paymentIntent.metadata.changeOrderId, feePaidAt: { not: null } },
      data: { feePaidAt: null },
    });
    if (updated.count > 0) revertedLiveItem = 'change order';
  }

  after(() => sendRefundIssuedEmail({ to: pro.user.email, amountCents: refund.amount }));
  after(() =>
    notify({
      userId: pro.userId,
      type: 'REFUND_ISSUED',
      title: revertedLiveItem
        ? `A refund of $${(refund.amount / 100).toFixed(2)} was issued to your card — that ${revertedLiveItem} is no longer live`
        : `A refund of $${(refund.amount / 100).toFixed(2)} was issued to your card`,
      url: '/dashboard/pro/receipts',
    }),
  );

  return NextResponse.json({ id: refund.id, amount: refund.amount });
}
