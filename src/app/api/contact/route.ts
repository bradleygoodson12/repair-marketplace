import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { authOptions } from '@/lib/auth';
import { sendSupportConfirmationEmail, sendSupportMessageEmail } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const schema = z.object({
  name: z.string().trim().min(1).optional(),
  email: z.string().trim().toLowerCase().email(),
  message: z.string().trim().min(1).max(5000),
});

// Public, no-login endpoint — anyone with a question (including a visitor
// who hasn't signed up yet) needs a way to reach support, so this is
// rate-limited by IP rather than requiring a session.
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const allowed = await checkRateLimit(`contact:${ip}`, 5, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many messages sent from this connection — try again later.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { name, email, message } = parsed.data;

  const session = await getServerSession(authOptions);

  const supportMessage = await prisma.supportMessage.create({
    data: {
      name: name || null,
      email,
      message,
      userId: session?.user?.id ?? null,
    },
  });

  after(() => sendSupportMessageEmail({ name: name || null, email, message }));
  after(() => sendSupportConfirmationEmail({ to: email, name: name || null }));

  return NextResponse.json({ id: supportMessage.id });
}
