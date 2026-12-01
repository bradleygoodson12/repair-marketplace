import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { slugify, uniqueSlug } from '@/lib/slug';

const schema = z.object({
  companyName: z.string().trim().min(1),
  contactName: z.string().trim().optional(),
  contactPhone: z.string().trim().optional(),
  logoUrl: z.string().url().nullable().optional(),
  clientConsentAcknowledged: z.boolean().optional(),
});

// Self-serve equivalent of /api/admin/inspectors — the inspector completing
// their own profile, same as how a pro fills in ProProfile after signing up.
// No verification gate: an inspector isn't performing repair work, so the
// trust/safety stakes are lower than a pro and a manual review step isn't
// worth the friction.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'INSPECTOR') {
    return NextResponse.json({ error: 'Only inspector accounts can create an inspector profile.' }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { companyName, contactName, contactPhone, logoUrl, clientConsentAcknowledged } = parsed.data;

  const existing = await prisma.inspectorPartner.findUnique({ where: { userId: session.user.id } });

  if (existing) {
    const updated = await prisma.inspectorPartner.update({
      where: { id: existing.id },
      data: {
        companyName,
        contactName: contactName || null,
        contactPhone: contactPhone || null,
        logoUrl: logoUrl ?? null,
      },
    });
    return NextResponse.json({ id: updated.id, slug: updated.slug });
  }

  // Required only on first-time setup, not on later edits — this is the
  // one-time attestation referenced in the Terms of Service's "Inspector
  // accounts and client information" section.
  if (!clientConsentAcknowledged) {
    return NextResponse.json(
      { error: 'You must confirm you will only share client information with their explicit consent.' },
      { status: 400 },
    );
  }

  const slug = await uniqueSlug(slugify(companyName), (s) =>
    prisma.inspectorPartner.findUnique({ where: { slug: s } }).then((r) => !!r),
  );

  const inspector = await prisma.inspectorPartner.create({
    data: {
      userId: session.user.id,
      slug,
      companyName,
      contactName: contactName || null,
      contactEmail: session.user.email ?? null,
      contactPhone: contactPhone || null,
      logoUrl: logoUrl ?? null,
      clientConsentAcknowledgedAt: new Date(),
    },
  });

  return NextResponse.json({ id: inspector.id, slug: inspector.slug });
}
