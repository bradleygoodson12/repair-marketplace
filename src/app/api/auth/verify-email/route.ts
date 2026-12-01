import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { consumeAuthToken } from '@/lib/auth-tokens';
import { sendCustomerWelcomeEmail } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const schema = z.object({ token: z.string().min(1) });

export async function POST(req: Request) {
  const allowed = await checkRateLimit(`verify-email:${getClientIp(req)}`, 20, 15 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const record = await consumeAuthToken(parsed.data.token, 'EMAIL_VERIFY');
  if (!record) {
    return NextResponse.json({ error: 'This verification link is invalid or has expired.' }, { status: 400 });
  }

  const user = await prisma.user.update({ where: { id: record.userId }, data: { emailVerified: new Date() } });

  // Pros get their welcome email at profile creation (a more specific
  // moment); inspectors already get dedicated onboarding in their own
  // signup flow. Verification is the closest equivalent "activation"
  // moment for a customer/agent account, which has no separate profile
  // step of its own.
  if (user.role === 'CUSTOMER') {
    after(() => sendCustomerWelcomeEmail({ to: user.email, name: user.name }));
  }

  return NextResponse.json({ ok: true });
}
