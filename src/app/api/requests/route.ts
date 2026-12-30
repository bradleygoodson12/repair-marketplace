import { getServerSession } from 'next-auth';
import { NextResponse, after } from 'next/server';
import { z } from 'zod';

import { isOwnBlobUrl } from '@/lib/attachments';
import { authOptions } from '@/lib/auth';
import { createAuthToken } from '@/lib/auth-tokens';
import { sendGuestRequestClaimEmail, sendRequestSubmittedEmail } from '@/lib/email';
import { findOrCreateCustomerAccount } from '@/lib/find-or-create-customer';
import { isInLaunchArea, OUT_OF_LAUNCH_AREA_MESSAGE } from '@/lib/launch-area';
import { notifyInvitedContractors, notifyMatchingPros } from '@/lib/notifications';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const CLAIM_ACCOUNT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CLAIM_ACCOUNT_TTL_DAYS = 7;

const schema = z.object({
  categoryId: z.string(),
  title: z.string().min(1),
  description: z.string().min(1),
  preferredDate: z.string().nullable().optional(),
  photoUrls: z.array(z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.')).max(5).optional(),
  phone: z.string().trim().min(7, 'Enter a phone number.').max(30),
  // Only used when posting without an account — ignored (the account's own
  // name/email are used instead) when a session is present.
  guestName: z.string().trim().min(1).max(200).optional(),
  guestEmail: z.string().trim().email().max(200).optional(),
  // Extra people (e.g. the agent's buyer/seller) who get a copy of every
  // quote notification for this request.
  ccEmails: z.array(z.string().trim().email()).max(5).optional().default([]),
  payAtCloseRequested: z.boolean().optional(),
  termsAcknowledged: z.boolean().refine((v) => v === true, 'You must agree to the Terms of Service to submit a request.'),
  postedAsAgent: z.boolean().optional(),
  clientName: z.string().max(200).optional(),
  clientEmail: z.string().email().max(200).optional().or(z.literal('')),
  clientPhone: z.string().max(30).optional(),
  property: z.object({
    addressLine1: z.string().min(1),
    addressLine2: z.string().optional(),
    city: z.string().min(1),
    state: z.string().min(1),
    zip: z.string().min(1),
  }),
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);

  // Posting a request emails every matching pro — cap it so one account (or,
  // for a signed-out submission, one IP) can't blast the same
  // lead-notification fan-out over and over.
  const rateLimitKey = session?.user ? `post-request:${session.user.id}` : `post-request:guest:${getClientIp(req)}`;
  const allowed = await checkRateLimit(rateLimitKey, 20, 60 * 60 * 1000);
  if (!allowed) {
    return NextResponse.json({ error: 'Too many job posts. Try again in a bit.' }, { status: 429 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const {
    categoryId,
    title,
    description,
    preferredDate,
    photoUrls,
    phone,
    guestName,
    guestEmail,
    ccEmails,
    payAtCloseRequested,
    termsAcknowledged,
    postedAsAgent,
    clientName,
    clientEmail,
    clientPhone,
    property,
  } = parsed.data;

  // Resolve who this request belongs to: the signed-in customer, or — for a
  // guest submission — an existing or brand-new CUSTOMER account found/made
  // by email, same helper and claim-email pattern already used when an
  // inspector names a client who has no account yet (see
  // find-or-create-customer.ts and api/inspector/repair-documents).
  let customerId: string;
  let isNewOrUnclaimedAccount = false;
  if (session?.user) {
    customerId = session.user.id;
  } else {
    if (!guestName || !guestEmail) {
      return NextResponse.json({ error: 'Enter your name and email.' }, { status: 400 });
    }
    const resolved = await findOrCreateCustomerAccount({ name: guestName, email: guestEmail, phone });
    // A non-customer account, or a real, already-claimed (verified)
    // customer account, both mean someone already has an established claim
    // on this email — writing a new request into their account with no
    // proof the submitter owns that inbox would let anyone plant data in a
    // stranger's real account. Both get the identical response so neither
    // can be told apart from the outside. An unclaimed ('found' but never
    // verified) account is still fair game, same as before — nobody has a
    // real claim on it yet.
    if (resolved.status === 'role_conflict' || (resolved.status === 'found' && resolved.user.emailVerified !== null)) {
      return NextResponse.json(
        {
          error: `${guestEmail} already has a Repair Bee account. Log in to post this request from there instead.`,
        },
        { status: 409 },
      );
    }
    customerId = resolved.user.id;
    isNewOrUnclaimedAccount = resolved.user.emailVerified === null;
  }

  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) {
    return NextResponse.json({ error: 'Not a valid service category.' }, { status: 400 });
  }

  if (!isInLaunchArea(property.zip)) {
    return NextResponse.json({ error: OUT_OF_LAUNCH_AREA_MESSAGE }, { status: 403 });
  }

  const request = await prisma.$transaction(async (tx) => {
    // Kept on the account (not just this request) so it's already filled in
    // next time, and so it's there the moment any future request of theirs
    // gets accepted — not shared with a pro until then (see requests/[id]).
    await tx.user.update({ where: { id: customerId }, data: { phone } });

    const createdProperty = await tx.property.create({
      data: { ownerId: customerId, ...property },
    });

    return tx.serviceRequest.create({
      data: {
        customerId,
        propertyId: createdProperty.id,
        categoryId,
        title,
        description,
        preferredDate: preferredDate ? new Date(preferredDate) : null,
        photoUrls: photoUrls ?? [],
        ccEmails,
        payAtCloseRequested: payAtCloseRequested ?? false,
        termsAcknowledgedAt: termsAcknowledged ? new Date() : null,
        postedAsAgent: postedAsAgent ?? false,
        clientName: postedAsAgent ? clientName?.trim() || null : null,
        clientEmail: postedAsAgent ? clientEmail?.trim() || null : null,
        clientPhone: postedAsAgent ? clientPhone?.trim() || null : null,
      },
    });
  });

  after(() => notifyMatchingPros(request.id));
  after(() => notifyInvitedContractors(request.id));

  // A signed-in customer gets the normal "your request is live" email and
  // can go straight to the request page. A guest — whether this created a
  // brand-new account or found an existing one that was never claimed —
  // instead gets a claim link, since there's no session to show them
  // anything with yet; everyone else just gets the normal confirmation.
  if (session?.user?.email) {
    after(() => sendRequestSubmittedEmail({ to: session.user.email!, requestTitle: title, requestId: request.id }));
  } else if (isNewOrUnclaimedAccount && guestEmail) {
    after(async () => {
      const token = await createAuthToken(customerId, 'PASSWORD_RESET', CLAIM_ACCOUNT_TTL_MS);
      await sendGuestRequestClaimEmail({
        to: guestEmail,
        name: guestName!,
        requestTitle: title,
        token,
        expiresInDays: CLAIM_ACCOUNT_TTL_DAYS,
      });
    });
  } else if (guestEmail) {
    after(() => sendRequestSubmittedEmail({ to: guestEmail, requestTitle: title, requestId: request.id }));
  }

  after(() =>
    notify({
      userId: customerId,
      type: 'REQUEST_SUBMITTED',
      title: `Request submitted: ${title}`,
      url: `/requests/${request.id}`,
    }),
  );

  return NextResponse.json({ id: request.id, claimRequired: isNewOrUnclaimedAccount });
}
