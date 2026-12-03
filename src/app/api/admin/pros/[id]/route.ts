import { after, NextResponse } from 'next/server';
import { z } from 'zod';

import { getAdminSession } from '@/lib/admin';
import { deriveServiceLocation, hasOpenCapacity, offerNextWaitlistSpot } from '@/lib/capacity';
import { isInLaunchArea, OUT_OF_LAUNCH_AREA_MESSAGE } from '@/lib/launch-area';
import { sendWaitlistJoinedEmail } from '@/lib/email';
import { prisma } from '@/lib/prisma';

const schema = z.object({
  businessName: z.string().trim().min(1),
  bio: z.string().trim().min(1),
  yearsExperience: z.number().int().nonnegative(),
  hourlyRateCents: z.number().int().positive().nullable().optional(),
  serviceZip: z.string().trim().min(1),
  serviceRadiusMiles: z.number().int().positive(),
  categoryIds: z.array(z.string()),
  licenseNumber: z.string().trim().max(100).nullable().optional(),
  isLicensed: z.boolean().optional(),
  isInsured: z.boolean().optional(),
});

// Lets an admin directly correct a pro's own business details (name, bio,
// rate, service area, categories, license info) -- e.g. a pro who's hard
// to reach, or a listing that needs a quick fix without waiting on them.
// Deliberately lighter than the pro's own self-service save
// (/api/pro-profile): no welcome email or "new pro pending" notification,
// since those only make sense the first time a profile is created, not on
// an edit of one that already exists. Category capacity is still enforced
// the same way so an admin edit can't silently bust the per-city cap.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });

  const { id } = await params;
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { categoryIds, ...profileData } = parsed.data;

  const existingProfile = await prisma.proProfile.findUnique({
    where: { id },
    include: { categories: true, user: true },
  });
  if (!existingProfile) return NextResponse.json({ error: 'Pro profile not found.' }, { status: 404 });

  const oldCategoryIds = existingProfile.categories.map((c) => c.categoryId);
  const oldCity = existingProfile.serviceCity;
  const oldState = existingProfile.serviceState;

  const location = deriveServiceLocation(profileData.serviceZip);
  if (!location) return NextResponse.json({ error: 'That zip code was not recognized.' }, { status: 400 });
  // Only gate on the launch area when the zip is actually changing -- an
  // admin fixing a pro's name or bio shouldn't be blocked just because
  // that pro's existing (unchanged) zip predates the current launch area,
  // or the launch area has since narrowed.
  const zipChanged = profileData.serviceZip !== existingProfile.serviceZip;
  if (zipChanged && !isInLaunchArea(profileData.serviceZip)) {
    return NextResponse.json({ error: OUT_OF_LAUNCH_AREA_MESSAGE }, { status: 403 });
  }

  const addedCategoryIds = categoryIds.filter((cid) => !oldCategoryIds.includes(cid));
  const removedCategoryIds = oldCategoryIds.filter((cid) => !categoryIds.includes(cid));

  const fullCategoryIds: string[] = [];
  for (const categoryId of addedCategoryIds) {
    const open = await hasOpenCapacity(categoryId, location.city, location.state);
    if (!open) fullCategoryIds.push(categoryId);
  }
  const finalCategoryIds = categoryIds.filter((cid) => !fullCategoryIds.includes(cid));

  const profile = await prisma.proProfile.update({
    where: { id },
    data: { ...profileData, serviceCity: location.city, serviceState: location.state },
  });

  await prisma.proProfileCategory.deleteMany({ where: { proProfileId: profile.id } });
  await prisma.proProfileCategory.createMany({
    data: finalCategoryIds.map((categoryId) => ({ proProfileId: profile.id, categoryId })),
  });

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
    after(() =>
      Promise.all(
        fullCategories.map((category) =>
          sendWaitlistJoinedEmail({
            to: existingProfile.user.email,
            categoryName: category.name,
            city: location.city,
            state: location.state,
          }),
        ),
      ),
    );
  }

  if (removedCategoryIds.length > 0 && oldCity && oldState) {
    after(() => Promise.all(removedCategoryIds.map((categoryId) => offerNextWaitlistSpot(categoryId, oldCity, oldState))));
  }

  return NextResponse.json({ id: profile.id, waitlistedCategoryNames });
}
