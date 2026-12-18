import { headers } from 'next/headers';
import { NextResponse, after } from 'next/server';
import type Stripe from 'stripe';

import { notifyChangeOrderLive } from '@/lib/change-order-fee';
import { sendQuoteConfirmationEmail, sendQuoteSubmittedEmail, sendSubscriptionPastDueEmail } from '@/lib/email';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';
import { stripe } from '@/lib/stripe';

function subscriptionStatusFromStripe(status: Stripe.Subscription.Status): 'ACTIVE' | 'PAST_DUE' | 'CANCELED' {
  if (status === 'active' || status === 'trialing') return 'ACTIVE';
  if (status === 'past_due' || status === 'unpaid') return 'PAST_DUE';
  return 'CANCELED';
}

async function handleSubscriptionCheckout(checkoutSession: Stripe.Checkout.Session) {
  const proProfileId = checkoutSession.metadata?.proProfileId;
  if (!proProfileId || typeof checkoutSession.subscription !== 'string') return;

  const subscription = await stripe.subscriptions.retrieve(checkoutSession.subscription);

  await prisma.proProfile.update({
    where: { id: proProfileId },
    data: {
      stripeCustomerId: typeof checkoutSession.customer === 'string' ? checkoutSession.customer : null,
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscriptionStatusFromStripe(subscription.status),
      subscriptionCurrentPeriodEnd: new Date(subscription.items.data[0].current_period_end * 1000),
      // Successfully subscribing is the moment a pay-per-quote pro becomes
      // a subscriber — no separate "switch mode" step needed on their end.
      billingMode: 'SUBSCRIPTION',
    },
  });
}

// Pay-per-quote fee — a one-time payment, not a subscription. Clears the
// quote to send: marks it paid and (re)opens it up to the customer by
// moving the request to QUOTED, the step quote submission deferred while
// payment was pending. Idempotent against Stripe's at-least-once delivery
// since a second update just re-sets the same paidAt-ish state.
async function handleQuoteFeeCheckout(checkoutSession: Stripe.Checkout.Session) {
  const { kind, quoteId } = checkoutSession.metadata ?? {};
  if (kind !== 'quote_fee' || !quoteId) return;

  // Stripe delivers webhooks at-least-once, so two deliveries can race here.
  // Gating the update on quoteFeePaidAt: null makes the DB itself the
  // arbiter of which delivery is "first" — only one concurrent update can
  // match this where clause — instead of a separate read-then-check that
  // both deliveries could pass before either writes.
  const { count: firstDelivery } = await prisma.quote.updateMany({
    where: { id: quoteId, quoteFeePaidAt: null },
    data: { quoteFeePaidAt: new Date(), stripeSessionId: checkoutSession.id },
  });

  const quote = await prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      request: { include: { customer: true, property: true } },
      proProfile: { include: { user: true } },
    },
  });
  if (!quote) return;

  if (!firstDelivery) {
    // Already paid by an earlier delivery — still keep the session id current.
    await prisma.quote.update({ where: { id: quoteId }, data: { stripeSessionId: checkoutSession.id } });
  }

  await prisma.serviceRequest.update({ where: { id: quote.requestId }, data: { status: 'QUOTED' } });

  if (!firstDelivery) return;

  const propertyAddress = `${quote.request.property.addressLine1}, ${quote.request.property.city}, ${quote.request.property.state}`;

  for (const to of [quote.request.customer.email, ...quote.request.ccEmails]) {
    after(() =>
      sendQuoteSubmittedEmail({
        to,
        requestTitle: quote.request.title,
        propertyAddress,
        businessName: quote.proProfile.businessName,
        priceCents: quote.priceCents,
        priceMaxCents: quote.priceMaxCents,
        isEstimate: quote.isEstimate,
        requiresMoreInfo: quote.requiresMoreInfo,
        requestId: quote.requestId,
      }),
    );
  }
  after(() =>
    notify({
      userId: quote.request.customerId,
      type: 'QUOTE_SUBMITTED',
      title: `New quote submitted: ${quote.request.title}`,
      url: `/requests/${quote.requestId}`,
    }),
  );
  after(() =>
    sendQuoteConfirmationEmail({
      to: quote.proProfile.user.email,
      requestTitle: quote.request.title,
      propertyAddress,
      requestId: quote.requestId,
      feeChargedCents: quote.quoteFeeRequiredCents,
    }),
  );
}

// Mirrors handleQuoteFeeCheckout for ChangeOrder instead of Quote — marks
// the fee paid and, only on the first delivery (Stripe is at-least-once),
// fires the same live-notification path the free/subscriber path uses.
async function handleChangeOrderFeeCheckout(checkoutSession: Stripe.Checkout.Session) {
  const { kind, changeOrderId } = checkoutSession.metadata ?? {};
  if (kind !== 'change_order_fee' || !changeOrderId) return;

  // See handleQuoteFeeCheckout above: gating on feePaidAt: null makes the
  // DB the arbiter of which of Stripe's (at-least-once) deliveries is
  // first, closing the same race a read-then-check would leave open.
  const { count: firstDelivery } = await prisma.changeOrder.updateMany({
    where: { id: changeOrderId, feePaidAt: null },
    data: { feePaidAt: new Date(), stripeSessionId: checkoutSession.id },
  });

  if (!firstDelivery) {
    const existing = await prisma.changeOrder.findUnique({ where: { id: changeOrderId } });
    if (!existing) return;
    // Already paid by an earlier delivery — still keep the session id current.
    await prisma.changeOrder.update({ where: { id: changeOrderId }, data: { stripeSessionId: checkoutSession.id } });
    return;
  }

  await notifyChangeOrderLive(changeOrderId);
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  const proProfile = await prisma.proProfile.findFirst({
    where: { stripeSubscriptionId: subscription.id },
    include: { user: true },
  });
  if (!proProfile) return;

  const newStatus = subscriptionStatusFromStripe(subscription.status);

  await prisma.proProfile.update({
    where: { id: proProfile.id },
    data: {
      subscriptionStatus: newStatus,
      subscriptionCurrentPeriodEnd: new Date(subscription.items.data[0].current_period_end * 1000),
    },
  });

  // Only email on the transition into PAST_DUE, not on every webhook ping
  // while it stays that way.
  if (newStatus === 'PAST_DUE' && proProfile.subscriptionStatus !== 'PAST_DUE') {
    after(() =>
      sendSubscriptionPastDueEmail({ to: proProfile.user.email, businessName: proProfile.businessName }),
    );
    after(() =>
      notify({
        userId: proProfile.userId,
        type: 'SUBSCRIPTION_PAST_DUE',
        title: 'Your subscription payment is past due',
        url: '/dashboard/pro',
      }),
    );
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  const proProfile = await prisma.proProfile.findFirst({ where: { stripeSubscriptionId: subscription.id } });
  if (!proProfile) return;

  await prisma.proProfile.update({
    where: { id: proProfile.id },
    data: { subscriptionStatus: 'CANCELED' },
  });
}

export async function POST(req: Request) {
  const body = await req.text();
  const signature = (await headers()).get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return NextResponse.json({ error: 'Webhook not configured.' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    return NextResponse.json({ error: `Webhook signature verification failed.` }, { status: 400 });
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const checkoutSession = event.data.object as Stripe.Checkout.Session;
      if (checkoutSession.mode === 'payment') {
        if (checkoutSession.metadata?.kind === 'change_order_fee') {
          await handleChangeOrderFeeCheckout(checkoutSession);
        } else {
          await handleQuoteFeeCheckout(checkoutSession);
        }
      } else {
        await handleSubscriptionCheckout(checkoutSession);
      }
      break;
    }
    case 'customer.subscription.updated':
      await handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
      break;
    case 'customer.subscription.deleted':
      await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
      break;
  }

  return NextResponse.json({ received: true });
}
