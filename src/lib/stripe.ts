import Stripe from 'stripe';

const secretKey = process.env.STRIPE_SECRET_KEY;

// A placeholder key lets the app boot in dev before Stripe keys are configured;
// any real checkout/webhook call will still fail loudly against the test account.
export const stripe = new Stripe(secretKey || 'sk_test_placeholder', {
  apiVersion: '2026-08-26.dahlia',
});

// Used wherever we retrieve a previously-saved Stripe id (a customer, a
// checkout session) just to check whether it's still reusable: true only
// means "this id genuinely doesn't exist on Stripe anymore," never "Stripe
// had a blip" (rate limit, timeout, auth hiccup) — those should be retried
// or surfaced, not silently treated as "go ahead and create a duplicate."
export function isMissingResourceError(error: unknown): boolean {
  return error instanceof Stripe.errors.StripeInvalidRequestError && error.code === 'resource_missing';
}
