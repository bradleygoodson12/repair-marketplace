import { after, NextResponse } from 'next/server';
import { z } from 'zod';

import { getAdminSession } from '@/lib/admin';
import { offerNextWaitlistSpot } from '@/lib/capacity';
import { sendRoleChangedEmail } from '@/lib/email';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';

const schema = z.object({ role: z.enum(['CUSTOMER', 'PRO', 'INSPECTOR']) });

const DASHBOARD_PATH: Record<'CUSTOMER' | 'PRO' | 'INSPECTOR', string> = {
  CUSTOMER: '/dashboard/customer',
  PRO: '/dashboard/pro',
  INSPECTOR: '/dashboard/inspector',
};

// Corrects a mis-signup (picked the wrong account type) without losing any
// data tied to the old one: existing ProProfile/InspectorPartner rows are
// left in place, not deleted, in case the switch is ever reversed.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });

  const { id } = await params;
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const newRole = parsed.data.role;

  if (id === session.user.id) {
    return NextResponse.json({ error: "You can't change your own account type." }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({
    where: { id },
    include: { proProfile: { include: { categories: true } } },
  });
  if (!existing) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  if (existing.role === 'ADMIN') {
    return NextResponse.json({ error: "An admin account's type can't be changed here." }, { status: 400 });
  }
  if (existing.role === newRole) {
    return NextResponse.json({ error: 'That account is already that type.' }, { status: 409 });
  }

  await prisma.user.update({ where: { id }, data: { role: newRole } });

  // Leaving the PRO role entirely means this profile shouldn't keep
  // occupying a category/city capacity slot — the cap's own counting query
  // only checks ProProfile.verified and User.suspended, not the user's
  // current role, so a still-verified profile here would otherwise go on
  // silently counting against the cap forever. Unverifying it (rather than
  // deleting it) mirrors the existing admin "Unverify" action exactly, and
  // offers each freed slot to its waitlist the same way that does.
  const profile = existing.proProfile;
  if (existing.role === 'PRO' && newRole !== 'PRO' && profile?.verified) {
    await prisma.proProfile.update({ where: { id: profile.id }, data: { verified: false } });
    if (profile.serviceCity && profile.serviceState) {
      const { serviceCity, serviceState } = profile;
      after(() =>
        Promise.all(profile.categories.map((c) => offerNextWaitlistSpot(c.categoryId, serviceCity, serviceState))),
      );
    }
  }

  after(() => sendRoleChangedEmail({ to: existing.email, name: existing.name, newRole }));
  after(() =>
    notify({
      userId: existing.id,
      type: 'ACCOUNT_TYPE_CHANGED',
      title: 'Your account type was changed — review your profile',
      url: DASHBOARD_PATH[newRole],
    }),
  );

  return NextResponse.json({ ok: true });
}
