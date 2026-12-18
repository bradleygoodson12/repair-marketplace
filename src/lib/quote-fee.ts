import { prisma } from '@/lib/prisma';
import { isMissingResourceError, stripe } from '@/lib/stripe';

// Shared by the initial quote submission (which creates the checkout
// inline) and the standalone "complete payment" retry route, so a pro who
// navigates away before paying can come back and finish without
// resubmitting their quote.
export async function createQuoteFeeCheckoutSession(params: {
  quoteId: string;
  requestId: string;
  requestTitle: string;
  stripeCustomerId: string;
  // The amount actually stored on the quote (quote.quoteFeeRequiredCents),
  // locked in at submission time — never QUOTE_PRICE_CENTS read live, which
  // would silently reprice an existing unpaid quote if that constant ever
  // changes before the pro gets around to paying it.
  amountCents: number;
}) {
  const origin = process.env.NEXTAUTH_URL || 'http://localhost:3000';

  // A double-click, a second tab, or re-opening "pay" before the first
  // attempt finished could otherwise mint a second valid Checkout Session —
  // and if the pro completes both, they're charged twice. Reuse a still-open
  // one instead of creating a new one whenever possible.
  const existing = await prisma.quote.findUnique({
    where: { id: params.quoteId },
    select: { stripeSessionId: true },
  });
  if (existing?.stripeSessionId) {
    try {
      const existingSession = await stripe.checkout.sessions.retrieve(existing.stripeSessionId);
      if (existingSession.status === 'open' && existingSession.url) {
        return existingSession.url;
      }
    } catch (error) {
      // Only a genuinely-gone session falls through to create a new one —
      // a transient failure here must not risk minting a second valid
      // Checkout Session alongside one that's actually still open and
      // payable (the exact double-charge risk this reuse check exists to
      // prevent).
      if (!isMissingResourceError(error)) throw error;
    }
  }

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    customer: params.stripeCustomerId,
    submit_type: 'pay',
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: { name: `Quote fee: ${params.requestTitle}` },
          unit_amount: params.amountCents,
        },
        quantity: 1,
      },
    ],
    // A proper Stripe-generated invoice/PDF for the pro's own records, on
    // top of our own receipt email — this is a one-time payment, so it
    // isn't invoiced automatically the way a subscription is.
    invoice_creation: {
      enabled: true,
      invoice_data: { description: `Repair Bee quote fee — ${params.requestTitle}` },
    },
    metadata: { kind: 'quote_fee', quoteId: params.quoteId },
    // Session metadata alone doesn't carry over to the PaymentIntent Stripe
    // creates underneath it — copying it here too is what lets the admin
    // refund tool (api/admin/billing/refund) map a PaymentIntent id straight
    // back to this quote, since that's all it has to go on.
    payment_intent_data: { metadata: { kind: 'quote_fee', quoteId: params.quoteId } },
    success_url: `${origin}/dashboard/pro?quote=paid`,
    cancel_url: `${origin}/requests/${params.requestId}?quote=payment_cancelled`,
  });

  await prisma.quote.update({ where: { id: params.quoteId }, data: { stripeSessionId: checkoutSession.id } });

  return checkoutSession.url;
}
