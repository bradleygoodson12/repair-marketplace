import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { isOwnBlobUrl } from '@/lib/attachments';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rate-limit';
import { runRepairDocumentExtraction } from '@/lib/repair-document-extraction';

// Claude can take well past a normal request/response cycle to read and
// analyze a multi-page PDF. Rather than make the agent stare at a spinner
// for up to a minute, the route returns as soon as the document row exists
// and runs the actual analysis in the background via `after()` — the
// review page polls for READY/FAILED instead.
//
// This bounds that whole background run, not just the initial response —
// a long/multi-page report (especially with several embedded photos, now
// reachable up to 20MB) can take several minutes, and a hard platform
// timeout kills the invocation outright (not a catchable JS error), leaving
// the document stuck in PROCESSING forever with no FAILED update. 600s
// gives real headroom for the largest documents this app now accepts,
// still comfortably under Fluid compute's 800s no-special-config ceiling.
// Keep STALE_PROCESSING_MS (repair-document-extraction.ts) above this.
export const maxDuration = 600;

const blobUrl = z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.');

const schema = z.object({
  fileUrl: blobUrl,
  filename: z.string().min(1),
  supportingDocumentUrls: z.array(blobUrl).default([]),
  // Inspector referral slug, if this upload came in via an inspector's link
  // (see InspectorPartner) — resolved below rather than trusted as-is, since
  // it's just a query param anyone could edit.
  inspectorRef: z.string().nullish(),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
  }

  // Each upload triggers a multi-page document analysis call to Anthropic —
  // the most expensive AI call in the app, so this gets the tightest cap.
  const allowed = await checkRateLimit(`repair-document:${session.user.id}`, 10, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many document uploads. Try again in a bit.' }, { status: 429 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { fileUrl, filename, supportingDocumentUrls, inspectorRef } = parsed.data;

  const inspector = inspectorRef
    ? await prisma.inspectorPartner.findUnique({ where: { slug: inspectorRef, active: true } })
    : null;

  const document = await prisma.repairDocument.create({
    data: {
      customerId: session.user.id,
      fileUrl,
      originalFilename: filename,
      supportingDocumentUrls,
      status: 'PROCESSING',
      referredByInspectorId: inspector?.id ?? null,
    },
  });

  after(() => runRepairDocumentExtraction(document.id, fileUrl));

  return NextResponse.json({ id: document.id });
}
