import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { authOptions } from '@/lib/auth';
import { createAuthToken } from '@/lib/auth-tokens';
import { sendGuestAccountStartedEmail } from '@/lib/email';
import { findOrCreateCustomerAccount } from '@/lib/find-or-create-customer';
import { establishGuestSession } from '@/lib/guest-session';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const CLAIM_ACCOUNT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CLAIM_ACCOUNT_TTL_DAYS = 7;

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().min(7, 'Enter a phone number.').max(30),
});

// Lets a signed-out visitor start a multi-step flow (today: the repair-list
// upload at /request/upload) as themselves, without first clicking an email
// link. Resolves/creates their CUSTOMER account by email (same helper and
// trust boundary as the single-job guest path in api/requests) and then
// logs them into this browser directly, so everything downstream — upload,
// review, submit — runs as an ordinary logged-in customer instead of
// needing its own guest-awareness bolted on at every step.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user) {
    return NextResponse.json({ error: 'Already signed in.' }, { status: 409 });
  }

  const allowed = await checkRateLimit(`guest-session:${getClientIp(req)}`, 10, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many attempts. Try again in a bit.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { name, email, phone } = parsed.data;

  const resolved = await findOrCreateCustomerAccount({ name, email, phone });
  // Only a brand-new account (made right now, by this exact request) is
  // safe to log the caller straight into. A 'found' account — even one
  // that's never been claimed — already has *some* prior claim on this
  // email (the real owner, or an earlier guest session), and we have no
  // proof this caller is that same person; auto-logging them in would be a
  // full session takeover of someone else's account. role_conflict gets the
  // identical response so the two can't be told apart from the outside.
  if (resolved.status !== 'created') {
    return NextResponse.json(
      {
        error: `${email} already has a Repair Bee account. Log in, or use "Forgot password" to get back in, then continue from there.`,
      },
      { status: 409 },
    );
  }

  await establishGuestSession(resolved.user);

  after(async () => {
    const token = await createAuthToken(resolved.user.id, 'PASSWORD_RESET', CLAIM_ACCOUNT_TTL_MS);
    await sendGuestAccountStartedEmail({
      to: resolved.user.email,
      name: resolved.user.name,
      token,
      expiresInDays: CLAIM_ACCOUNT_TTL_DAYS,
    });
  });

  return NextResponse.json({ ok: true });
}
