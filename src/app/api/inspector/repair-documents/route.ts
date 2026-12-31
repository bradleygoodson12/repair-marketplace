import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { isOwnBlobUrl } from '@/lib/attachments';
import { authOptions } from '@/lib/auth';
import { findOrCreateCustomerAccount } from '@/lib/find-or-create-customer';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { runRepairDocumentExtraction } from '@/lib/repair-document-extraction';

// Same reasoning as api/repair-documents/route.ts: this bounds the whole
// background analysis run (not just the initial response), long enough
// that a multi-page report (up to the 20MB this app now accepts) doesn't
// get hard-killed mid-run.
export const maxDuration = 600;

const blobUrl = z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.');

const schema = z.object({
  // The real estate agent and/or buyer this batch of requests belongs to —
  // they become the actual Repair Bee customer (see
  // find-or-create-customer.ts), not the inspector. Every quote notification
  // for the requests created from this document goes to them; the inspector
  // never appears as a recipient.
  primaryContactName: z.string().trim().min(1, 'Enter a name.'),
  primaryContactEmail: z.string().trim().email('Enter a valid email.'),
  primaryContactPhone: z.string().trim().min(7, 'Enter a phone number.').max(30),
  fileUrl: blobUrl,
  filename: z.string().min(1),
  supportingDocumentUrls: z.array(blobUrl).default([]),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'INSPECTOR') {
    return NextResponse.json({ error: 'Only inspectors can use this upload.' }, { status: 403 });
  }

  const inspector = await prisma.inspectorPartner.findUnique({ where: { userId: session.user.id } });
  if (!inspector) {
    return NextResponse.json({ error: 'Set up your inspector profile first.' }, { status: 403 });
  }

  // Same cap as the customer upload path (api/repair-documents) — one
  // multi-page document-analysis call to Anthropic per upload, the most
  // expensive AI call in the app.
  const allowed = await checkRateLimit(`repair-document:${session.user.id}`, 10, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many document uploads. Try again in a bit.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { primaryContactName, primaryContactEmail, primaryContactPhone, fileUrl, filename, supportingDocumentUrls } =
    parsed.data;

  const resolved = await findOrCreateCustomerAccount({
    name: primaryContactName,
    email: primaryContactEmail,
    phone: primaryContactPhone,
  });
  if (resolved.status === 'role_conflict') {
    const roleName = resolved.existingRole.toLowerCase();
    const article = /^[aeiou]/.test(roleName) ? 'an' : 'a';
    return NextResponse.json(
      {
        error: `${primaryContactEmail} already has a Repair Bee account as ${article} ${roleName}, so it can't also be used as the customer here. Use a different email for this contact.`,
      },
      { status: 409 },
    );
  }

  const document = await prisma.repairDocument.create({
    data: {
      customerId: resolved.user.id,
      fileUrl,
      originalFilename: filename,
      supportingDocumentUrls,
      status: 'PROCESSING',
      referredByInspectorId: inspector.id,
    },
  });

  after(() => runRepairDocumentExtraction(document.id, fileUrl));

  return NextResponse.json({ id: document.id });
}
