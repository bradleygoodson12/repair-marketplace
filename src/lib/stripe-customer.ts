import { prisma } from '@/lib/prisma';
import { isMissingResourceError, stripe } from '@/lib/stripe';

// One Stripe Customer per pro, reused across every checkout (quote fee or
// subscription) rather than letting Checkout create one ad hoc per session —
// keeps billing history, payment methods, and Radar's risk signal attached
// to a single identity instead of fragmenting across sessions.
export async function getOrCreateStripeCustomerId(
  proProfile: { id: string; stripeCustomerId: string | null },
  email: string,
): Promise<string> {
  if (proProfile.stripeCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(proProfile.stripeCustomerId);
      if (!existing.deleted) return proProfile.stripeCustomerId;
    } catch (error) {
      // Only a genuinely-gone customer (e.g. created against different API
      // keys before a reset) falls through to mint a fresh one — anything
      // else (a rate limit, a timeout) must not silently fragment this
      // pro's billing history across a second Stripe customer.
      if (!isMissingResourceError(error)) throw error;
    }
  }

  const customer = await stripe.customers.create({
    email,
    metadata: { proProfileId: proProfile.id },
  });

  await prisma.proProfile.update({
    where: { id: proProfile.id },
    data: { stripeCustomerId: customer.id },
  });

  return customer.id;
}
