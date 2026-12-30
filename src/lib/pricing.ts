// Pros are paid by customers directly, outside the app. The only money the
// app ever charges a pro is for sending quotes — either a flat fee per
// quote or a monthly subscription for unlimited quoting. Every pro must
// still be admin-vetted (`verified`) regardless of which billing mode they
// pick, and all leads are visible to every verified pro for free; the fee
// (if any) applies only when a pro actually submits a quote.
// $20/month is marketed as an early-bird/introductory rate, not the permanent
// price — copy referencing it should say so and should not make subscribing
// read as a no-brainer over pay-per-quote, which is the preferred default.
export const SUBSCRIPTION_PRICE_CENTS = 2000; // $20/month
export const QUOTE_PRICE_CENTS = 500; // $5/quote, pay only when you send one

// A single inspection-report upload can spin up several separate per-category
// requests at once (e.g. one line item each for HVAC, plumbing, electrical…).
// Charging the full per-quote fee on every one of those discourages a pro
// from bidding on more than one item from the same report, so a pro's first
// quote into a given upload still costs QUOTE_PRICE_CENTS, but every later
// quote they send into that SAME upload costs this instead — see
// lib/quote-batch-pricing.ts for how "same upload" is determined.
export const FOLLOWUP_QUOTE_PRICE_CENTS = 100; // $1/quote, for the 2nd+ quote into one multi-item upload

// Referral program: a pro earns this once a pro they referred is verified.
// Applied as a Stripe balance credit (one free month, since it matches
// SUBSCRIPTION_PRICE_CENTS) for an active subscriber, or as quote credits
// (spent QUOTE_PRICE_CENTS at a time) otherwise — see
// api/admin/pros/[id]/verify/route.ts and api/requests/[id]/quotes/route.ts.
export const REFERRAL_REWARD_CENTS = 2000; // $20
