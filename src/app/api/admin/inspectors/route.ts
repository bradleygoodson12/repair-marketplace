import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getAdminSession } from '@/lib/admin';
import { prisma } from '@/lib/prisma';
import { slugify, uniqueSlug } from '@/lib/slug';

const schema = z.object({
  companyName: z.string().trim().min(1),
  contactName: z.string().trim().optional(),
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
  contactPhone: z.string().trim().optional(),
});

export async function POST(req: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { companyName, contactName, contactEmail, contactPhone } = parsed.data;

  const slug = await uniqueSlug(slugify(companyName), (s) =>
    prisma.inspectorPartner.findUnique({ where: { slug: s } }).then((r) => !!r),
  );

  const inspector = await prisma.inspectorPartner.create({
    data: {
      slug,
      companyName,
      contactName: contactName || null,
      contactEmail: contactEmail || null,
      contactPhone: contactPhone || null,
    },
  });

  return NextResponse.json({ id: inspector.id, slug: inspector.slug });
}
