import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { sendMarketRequestEmail } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const schema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().optional(),
  zip: z.string().trim().min(1),
  cityLabel: z.string().trim().optional(),
});

// Public, no-login endpoint ("Want Repair Bee in your city?" form shown on
// /not-available) -- rate-limited by IP rather than by session, same as
// api/invite, since there's no account to tie this to.
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const allowed = await checkRateLimit(`market-request:${ip}`, 10, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many submissions from this connection — try again later.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { name, email, phone, zip, cityLabel } = parsed.data;

  const marketRequest = await prisma.marketRequest.create({
    data: {
      name,
      email,
      phone: phone || null,
      zip,
      cityLabel: cityLabel || null,
    },
  });

  after(async () => {
    const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { email: true } });
    await Promise.all(
      admins.map((admin) =>
        sendMarketRequestEmail({
          to: admin.email,
          name,
          email,
          phone: phone || null,
          zip,
          cityLabel: cityLabel || null,
        }),
      ),
    );
  });

  return NextResponse.json({ id: marketRequest.id });
}
