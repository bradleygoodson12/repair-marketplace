import { getServerSession } from 'next-auth';
import { cookies } from 'next/headers';
import { after, NextResponse } from 'next/server';
import { z } from 'zod';

import { isOwnBlobUrl } from '@/lib/attachments';
import { authOptions } from '@/lib/auth';
import { deriveServiceLocation, hasOpenCapacity, offerNextWaitlistSpot } from '@/lib/capacity';
import { sendNewProAutoApprovedEmail, sendNewProPendingEmail, sendProWelcomeEmail, sendWaitlistJoinedEmail } from '@/lib/email';
import { isInLaunchArea, OUT_OF_LAUNCH_AREA_MESSAGE } from '@/lib/launch-area';
import { notify } from '@/lib/notify';
import { prisma } from '@/lib/prisma';
import { QUOTE_PRICE_CENTS, SUBSCRIPTION_PRICE_CENTS } from '@/lib/pricing';
import { grantReferralRewardIfNeeded } from '@/lib/referral-reward';

const schema = z.object({
  businessName: z.string().min(1),
  bio: z.string().min(1),
  yearsExperience: z.number().int().nonnegative(),
  hourlyRateCents: z.number().int().positive().nullable().optional(),
  serviceZip: z.string().min(1),
  serviceRadiusMiles: z.number().int().positive(),
  // A pro can legitimately end up with zero active categories if every
  // trade they want is at capacity in their city — they're expected to join
  // the waitlist for those instead (see /api/pro-profile/waitlist).
  categoryIds: z.array(z.string()),
  photoUrl: z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.').nullable().optional(),
  licenseNumber: z.string().max(100).nullable().optional(),
  isLicensed: z.boolean().optional(),
  isInsured: z.boolean().optional(),
  licenseDocumentUrls: z.array(z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.')).max(5).optional(),
  portfolioPhotos: z
    .array(
      z.object({
        url: z.string().url().refine(isOwnBlobUrl, 'Must be an uploaded file.'),
        caption: z.string().trim().max(140).optional().default(''),
      }),
    )
    .max(12)
    .optional(),
  googleReviewUrl: z.string().trim().url().nullable().optional(),
  googleRating: z.number().min(0).max(5).nullable().optional(),
  googleReviewCount: z.number().int().nonnegative().nullable().optional(),
}).refine((data) => !(data.googleRating != null || data.googleReviewCount != null) || !!data.googleReviewUrl, {
  message: 'Add your Google review link along with the rating/count, so customers can verify it.',
  path: ['googleReviewUrl'],
});

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== 'PRO') {
    return NextResponse.json({ error: 'Only pro accounts can create a pro profile.' }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { categoryIds, portfolioPhotos, ...profileData } = parsed.data;

  // Stamped server-side, never trusted from the client -- "as of" on the
  // public badge reflects when the pro actually last touched these fields,
  // not whatever they could type in. Cleared back to null right along with
  // the fields themselves if a pro removes their Google review info.
  const hasGoogleReviewInfo = profileData.googleRating != null || profileData.googleReviewCount != null;
  const googleReviewsUpdatedAt = hasGoogleReviewInfo ? new Date() : null;

  const existingProfile = await prisma.proProfile.findUnique({
    where: { userId: session.user.id },
    include: { categories: true },
  });
  const oldCategoryIds = existingProfile?.categories.map((c) => c.categoryId) ?? [];
  const oldCity = existingProfile?.serviceCity ?? null;
  const oldState = existingProfile?.serviceState ?? null;

  const location = deriveServiceLocation(profileData.serviceZip);
  if (!location) {
    return NextResponse.json({ error: 'That zip code was not recognized.' }, { status: 400 });
  }

  if (!isInLaunchArea(profileData.serviceZip)) {
    return NextResponse.json({ error: OUT_OF_LAUNCH_AREA_MESSAGE }, { status: 403 });
  }

  // Capacity is only checked for categories genuinely new to this pro — an
  // existing category they already hold is never re-checked, even if a zip
  // change moves them to a different (possibly full) city. The cap limits
  // who can newly join a full trade in a city; it doesn't evict pros
  // already practicing there.
  const addedCategoryIds = categoryIds.filter((id) => !oldCategoryIds.includes(id));
  const removedCategoryIds = oldCategoryIds.filter((id) => !categoryIds.includes(id));

  // A category the picker showed as open can still fill between page load
  // and submit (or never got checked at all, on first-time signup before
  // any profile/city exists yet). Rather than reject the save outright —
  // which would leave a brand-new pro stuck with no profile to even attach
  // a waitlist entry to — fill what's open and waitlist the rest instead.
  const fullCategoryIds: string[] = [];
  for (const categoryId of addedCategoryIds) {
    const open = await hasOpenCapacity(categoryId, location.city, location.state);
    if (!open) fullCategoryIds.push(categoryId);
  }
  const finalCategoryIds = categoryIds.filter((id) => !fullCategoryIds.includes(id));

  // Instant auto-approval only ever applies the moment a brand-new profile
  // is first created — never retroactively on a later edit, e.g. adding a
  // category to an already-reviewed profile. A pro who holds zero final
  // categories yet (everything they picked was full/waitlisted) has nothing
  // to auto-approve into, so that falls through to ordinary manual review
  // like before.
  let autoApproved = false;
  let autoApprovedCategoryNames: string[] = [];
  if (!existingProfile && finalCategoryIds.length > 0) {
    const finalCategories = await prisma.category.findMany({
      where: { id: { in: finalCategoryIds } },
      select: { name: true, autoApprovable: true },
    });
    autoApproved = finalCategories.every((c) => c.autoApprovable);
    if (autoApproved) autoApprovedCategoryNames = finalCategories.map((c) => c.name);
  }

  // Referral attribution happens once, at creation, from the `rb_ref` cookie
  // dropped by visiting /pro/signup?ref=<referrerProProfileId> (see
  // components/referral-capture.tsx) — never on a later edit, so re-saving
  // an existing profile can't attribute (or re-attribute) a referral.
  let referredByProProfileId: string | null = null;
  if (!existingProfile) {
    const cookieStore = await cookies();
    const refCookie = cookieStore.get('rb_ref')?.value;
    if (refCookie) {
      const referrer = await prisma.proProfile.findUnique({ where: { id: refCookie }, select: { id: true } });
      if (referrer) referredByProProfileId = referrer.id;
      cookieStore.delete('rb_ref');
    }
  }

  const profile = await prisma.proProfile.upsert({
    where: { userId: session.user.id },
    update: { ...profileData, googleReviewsUpdatedAt, serviceCity: location.city, serviceState: location.state },
    create: {
      ...profileData,
      googleReviewsUpdatedAt,
      serviceCity: location.city,
      serviceState: location.state,
      userId: session.user.id,
      referredByProProfileId,
      verified: autoApproved,
    },
  });

  await prisma.proProfileCategory.deleteMany({ where: { proProfileId: profile.id } });
  await prisma.proProfileCategory.createMany({
    data: finalCategoryIds.map((categoryId) => ({ proProfileId: profile.id, categoryId })),
  });

  if (portfolioPhotos) {
    await prisma.portfolioPhoto.deleteMany({ where: { proProfileId: profile.id } });
    await prisma.portfolioPhoto.createMany({
      data: portfolioPhotos.map((p, order) => ({
        proProfileId: profile.id,
        url: p.url,
        caption: p.caption || null,
        order,
      })),
    });
  }

  let waitlistedCategoryNames: string[] = [];
  if (fullCategoryIds.length > 0) {
    const fullCategories = await prisma.category.findMany({ where: { id: { in: fullCategoryIds } } });
    waitlistedCategoryNames = fullCategories.map((c) => c.name);
    await Promise.all(
      fullCategories.map((category) =>
        prisma.categoryWaitlistEntry.upsert({
          where: {
            proProfileId_categoryId_city_state: {
              proProfileId: profile.id,
              categoryId: category.id,
              city: location.city,
              state: location.state,
            },
          },
          update: {},
          create: { proProfileId: profile.id, categoryId: category.id, city: location.city, state: location.state },
        }),
      ),
    );
    if (session.user.email) {
      after(() =>
        Promise.all(
          fullCategories.map((category) =>
            sendWaitlistJoinedEmail({
              to: session.user.email!,
              categoryName: category.name,
              city: location.city,
              state: location.state,
            }),
          ),
        ),
      );
    }
  }

  // Dropping a category (or being verified/suspended elsewhere) can free a
  // slot someone's been waiting on.
  if (removedCategoryIds.length > 0 && oldCity && oldState) {
    after(() => Promise.all(removedCategoryIds.map((categoryId) => offerNextWaitlistSpot(categoryId, oldCity, oldState))));
  }

  if (!existingProfile) {
    // Anyone who recommended this email as a preferred contractor before
    // this profile existed (an inspector or a customer/agent) gets their
    // recommendation marked as converted.
    if (session.user.email) {
      after(() =>
        prisma.preferredContractor.updateMany({
          where: { contractorEmail: session.user.email!.toLowerCase(), status: 'INVITED' },
          data: { status: 'JOINED', joinedProProfileId: profile.id, joinedAt: new Date() },
        }),
      );
    }

    if (autoApproved) {
      after(async () => {
        const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true, email: true } });
        await Promise.all(
          admins.map((admin) =>
            sendNewProAutoApprovedEmail({
              to: admin.email,
              businessName: profile.businessName,
              categoryNames: autoApprovedCategoryNames,
            }),
          ),
        );
        await Promise.all(
          admins.map((admin) =>
            notify({
              userId: admin.id,
              type: 'NEW_PRO_AUTO_APPROVED',
              title: `${profile.businessName} auto-approved — ${autoApprovedCategoryNames.join(', ')}`,
              url: '/admin/pros',
            }),
          ),
        );
      });
      // Unlike the manual-review path, this pro is verified from the exact
      // instant their categories are created (above), so there's no
      // unverified pile-up window to reconcile capacity for afterward —
      // the hasOpenCapacity check just above already reflects real-time
      // capacity at the moment they claimed their slot.
      await grantReferralRewardIfNeeded(profile);
    } else {
      after(async () => {
        const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true, email: true } });
        await Promise.all(
          admins.map((admin) => sendNewProPendingEmail({ to: admin.email, businessName: profile.businessName })),
        );
        await Promise.all(
          admins.map((admin) =>
            notify({
              userId: admin.id,
              type: 'NEW_PRO_PENDING',
              title: `${profile.businessName} is awaiting verification`,
              url: '/admin/pros',
            }),
          ),
        );
      });
    }
    if (session.user.email) {
      after(() =>
        sendProWelcomeEmail({
          to: session.user.email!,
          businessName: profile.businessName,
          quotePriceDollars: QUOTE_PRICE_CENTS / 100,
          subscriptionPriceDollars: SUBSCRIPTION_PRICE_CENTS / 100,
          verifiedImmediately: autoApproved,
        }),
      );
    }
  }

  return NextResponse.json({ id: profile.id, waitlistedCategoryNames });
}
