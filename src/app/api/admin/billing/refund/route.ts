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

  let refund;
  try {
    refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      amount: amountCents,
      metadata: {
        issuedByAdminId: session.user.id,
        issuedByAdminEmail: session.user.email ?? '',
        ...(note ? { note } : {}),
      },
    });
  } catch (error) {
    // Surfaced straight to the admin -- Stripe's own message already says
    // exactly what's wrong (already refunded, amount exceeds the charge,
    // card network declined the reversal, etc.), no need to translate it.
    const message = error instanceof Error ? error.message : 'Could not issue refund.';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  after(() => sendRefundIssuedEmail({ to: pro.user.email, amountCents: refund.amount }));
  after(() =>
    notify({
      userId: pro.userId,
      type: 'REFUND_ISSUED',
      title: `A refund of $${(refund.amount / 100).toFixed(2)} was issued to your card`,
      url: '/dashboard/pro/receipts',
    }),
  );

  return NextResponse.json({ id: refund.id, amount: refund.amount });
}
