import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { isOwnBlobUrl } from '@/lib/attachments';
import { authOptions } from '@/lib/auth';
import { createAuthToken } from '@/lib/auth-tokens';
import { sendInspectorReferralClaimEmail, sendRequestsBatchSubmittedEmail } from '@/lib/email';
import { notifyInvitedContractorsForRequests, notifyMatchingProsForRequests } from '@/lib/notifications';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';

const CLAIM_ACCOUNT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CLAIM_ACCOUNT_TTL_DAYS = 7;

const blobUrl = z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.');

const schema = z.object({
  property: z.object({
    addressLine1: z.string().min(1),
    city: z.string().min(1),
    state: z.string().min(1),
    zip: z.string().min(1),
  }),
  items: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().min(1),
        description: z.string().min(1),
        categoryId: z.string().min(1),
        photoUrls: z.array(blobUrl).max(5).default([]),
      }),
    )
    .min(1),
  supportingDocumentUrls: z.array(blobUrl).default([]),
  preferredDate: z.string().nullable().optional(),
  // Extra people (e.g. the other side not named as the primary contact —
  // the agent if a buyer was primary, or vice versa) who get a copy of
  // every quote notification for every request in this batch.
  ccEmails: z.array(z.string().trim().email()).max(5).optional().default([]),
  payAtCloseRequested: z.boolean().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'INSPECTOR') {
    return NextResponse.json({ error: 'Only inspectors can use this upload.' }, { status: 403 });
  }

  const inspector = await prisma.inspectorPartner.findUnique({ where: { userId: session.user.id } });
  if (!inspector) {
    return NextResponse.json({ error: 'Set up your inspector profile first.' }, { status: 403 });
  }

  const document = await prisma.repairDocument.findUnique({
    where: { id },
    include: { lineItems: true, customer: true },
  });
  // Ownership here is "did THIS inspector create it", not "is it addressed
  // to me" — the customer on an inspector-originated document is the
  // real estate agent/buyer, never the inspector.
  if (!document || document.referredByInspectorId !== inspector.id) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  if (document.status === 'SUBMITTED') {
    return NextResponse.json({ error: 'This document has already been submitted.' }, { status: 409 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { property, items, supportingDocumentUrls, preferredDate, ccEmails, payAtCloseRequested } = parsed.data;

  const validLineItemIds = new Set(document.lineItems.map((li) => li.id));

  const categoryIds = new Set(items.map((i) => i.categoryId));
  const validCategoryCount = await prisma.category.count({ where: { id: { in: [...categoryIds] } } });
  if (validCategoryCount !== categoryIds.size) {
    return NextResponse.json({ error: 'One or more items have an invalid category.' }, { status: 400 });
  }

  const attachmentUrls = [...new Set([document.fileUrl, ...supportingDocumentUrls])];
  const pageNumberById = new Map(document.lineItems.map((li) => [li.id, li.pageNumber]));
  const customerId = document.customerId;

  const createdProperty = await prisma.property.create({
    data: { ownerId: customerId, ...property },
  });

  const created: { id: string; title: string }[] = [];

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      const requestPhotoUrls = [...new Set([...item.photoUrls, ...attachmentUrls])];
      const request = await tx.serviceRequest.create({
        data: {
          customerId,
          propertyId: createdProperty.id,
          categoryId: item.categoryId,
          title: item.title,
          description: item.description,
          photoUrls: requestPhotoUrls,
          sourcePageNumber: pageNumberById.get(item.id) ?? null,
          preferredDate: preferredDate ? new Date(preferredDate) : null,
          ccEmails,
          payAtCloseRequested: payAtCloseRequested ?? false,
          referredByInspectorId: document.referredByInspectorId,
        },
      });
      if (validLineItemIds.has(item.id)) {
        await tx.repairLineItem.update({
          where: { id: item.id },
          data: {
            categoryId: item.categoryId,
            title: item.title,
            description: item.description,
            photoUrls: item.photoUrls,
            serviceRequestId: request.id,
          },
        });
      } else {
        await tx.repairLineItem.create({
          data: {
            repairDocumentId: document.id,
            rawText: item.title,
            title: item.title,
            description: item.description,
            categoryId: item.categoryId,
            photoUrls: item.photoUrls,
            serviceRequestId: request.id,
          },
        });
      }
      created.push({ id: request.id, title: request.title });
    }
    await tx.repairDocument.update({
      where: { id: document.id },
      data: { status: 'SUBMITTED', submittedAt: new Date(), supportingDocumentUrls },
    });
  });

  after(() => notifyMatchingProsForRequests(created.map((r) => r.id)));
  after(() => notifyInvitedContractorsForRequests(created.map((r) => r.id)));

  const propertyAddress = `${property.addressLine1}, ${property.city}, ${property.state}`;

  // The primary contact (agent/buyer) gets the real notification — a claim
  // link if this is a brand-new account, or the normal "requests submitted"
  // email if they already had one. The inspector gets a one-line in-app
  // confirmation that their submission went through, never an email, and
  // never anything about the quotes themselves as they come in later.
  if (document.customer.emailVerified === null) {
    after(async () => {
      const token = await createAuthToken(customerId, 'PASSWORD_RESET', CLAIM_ACCOUNT_TTL_MS);
      await sendInspectorReferralClaimEmail({
        to: document.customer.email,
        name: document.customer.name,
        inspectorCompanyName: inspector.companyName,
        items: created.map((r) => ({ title: r.title })),
        propertyAddress,
        token,
        expiresInDays: CLAIM_ACCOUNT_TTL_DAYS,
      });
    });
  } else {
    after(() =>
      sendRequestsBatchSubmittedEmail({
        to: document.customer.email,
        items: created.map((r) => ({ title: r.title })),
        propertyAddress,
      }),
    );
  }
  after(() =>
    notify({
      userId: customerId,
      type: 'REQUEST_SUBMITTED',
      title: `${created.length} request${created.length === 1 ? '' : 's'} submitted: ${property.addressLine1}`,
      url: '/dashboard/customer',
    }),
  );
  after(() =>
    notify({
      userId: session.user.id,
      type: 'REQUEST_SUBMITTED',
      title: `Sent ${created.length} request${created.length === 1 ? '' : 's'} to ${document.customer.name} for ${property.addressLine1}`,
      url: '/dashboard/inspector',
    }),
  );

  return NextResponse.json({ requests: created });
}
