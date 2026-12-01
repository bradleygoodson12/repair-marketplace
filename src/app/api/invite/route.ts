import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { sendPublicInviteEmail } from '@/lib/email';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const schema = z.object({
  inviteeName: z.string().trim().min(1),
  inviteeEmail: z.string().trim().toLowerCase().email(),
  inviteePhone: z.string().trim().optional(),
  role: z.enum(['CUSTOMER', 'PRO', 'INSPECTOR']),
  inviterName: z.string().trim().optional(),
  inviterEmail: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
});

// Public, no-login endpoint (homepage "Invite" button) — rate-limited by IP
// rather than by session, since there's no account to tie this to.
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const allowed = await checkRateLimit(`public-invite:${ip}`, 10, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many invites sent from this connection — try again later.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { inviteeName, inviteeEmail, inviteePhone, role, inviterName, inviterEmail } = parsed.data;

  const invite = await prisma.publicInvite.create({
    data: {
      inviteeName,
      inviteeEmail,
      inviteePhone: inviteePhone || null,
      role,
      inviterName: inviterName || null,
      inviterEmail: inviterEmail || null,
    },
  });

  after(() =>
    sendPublicInviteEmail({
      to: inviteeEmail,
      inviteeName,
      role,
      inviterName: inviterName || null,
    }),
  );

  return NextResponse.json({ id: invite.id });
}
