import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import type { User } from '@prisma/client';

import { prisma } from '@/lib/prisma';

export type FindOrCreateCustomerResult =
  | { status: 'found'; user: User }
  | { status: 'created'; user: User }
  // The email already belongs to a non-customer account (a pro, inspector,
  // or admin) — reusing it would create property/request rows that account
  // could never actually see, since every dashboard is routed by role.
  // Surfaced to the inspector as a clear error instead of silently
  // mismatching data to an account that can't use it.
  | { status: 'role_conflict'; existingRole: User['role'] };

// Used when someone other than the eventual account owner needs to name
// them up front — today, an inspector naming the real estate agent/buyer
// who should receive and manage a batch of repair quotes (see
// api/inspector/repair-documents). Never used for someone registering
// themselves; that's /api/register.
export async function findOrCreateCustomerAccount(params: {
  name: string;
  email: string;
  phone: string;
}): Promise<FindOrCreateCustomerResult> {
  const email = params.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    if (existing.role !== 'CUSTOMER') {
      return { status: 'role_conflict', existingRole: existing.role };
    }
    // Backfill phone only if they don't already have one on file — never
    // overwrite a real value on an existing account with whatever was typed
    // in on their behalf.
    const user = existing.phone
      ? existing
      : await prisma.user.update({ where: { id: existing.id }, data: { phone: params.phone } });
    return { status: 'found', user };
  }

  // Locked out of logging in with this until they set a real password via
  // the claim-account email, which reuses the existing password-reset flow
  // (see api/auth/reset-password/route.ts) — random, long, never surfaced
  // anywhere, and never meant to be guessed or used.
  const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
  const user = await prisma.user.create({
    data: {
      name: params.name,
      email,
      phone: params.phone,
      role: 'CUSTOMER',
      passwordHash,
      // Left null — they haven't proven ownership of this inbox yet. The
      // claim-account email's password-reset link verifies it the moment
      // they use it, same as a normal password reset does.
      emailVerified: null,
    },
  });
  return { status: 'created', user };
}
