import { after, NextResponse } from 'next/server';
import { z } from 'zod';

import { getAdminSession } from '@/lib/admin';
import { deriveServiceLocation, hasOpenCapacity } from '@/lib/capacity';
import { sendProWelcomeEmail } from '@/lib/email';
import { isInLaunchArea, OUT_OF_LAUNCH_AREA_MESSAGE } from '@/lib/launch-area';
import { prisma } from '@/lib/prisma';
import { QUOTE_PRICE_CENTS, SUBSCRIPTION_PRICE_CENTS } from '@/lib/pricing';

const schema = z.object({
  businessName: z.string().trim().min(1),
  serviceZip: z.string().trim().min(1),
  serviceRadiusMiles: z.number().int().positive(),
  categoryIds: z.array(z.string()).min(1, 'Select at least one category.'),
});

// Lets an admin get a user they've just switched to PRO (or any other
// PRO-role account missing a profile) properly categorized and visible on
// /admin/pros right away, instead of waiting on the user to self-serve
// their own profile. Auto-verified, since the admin entering it directly is
// the same trust level as the admin's existing "Verify" action, just
// skipped ahead rather than done as a separate step afterward.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });

  const { id } = await params;
  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { businessName, serviceZip, serviceRadiusMiles, categoryIds } = parsed.data;

  const user = await prisma.user.findUnique({ where: { id }, include: { proProfile: true } });
  if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  if (user.role !== 'PRO') {
    return NextResponse.json({ error: 'Only a PRO-role account can get a pro profile.' }, { status: 400 });
  }
  if (user.proProfile) {
    return NextResponse.json({ error: 'This account already has a pro profile.' }, { status: 409 });
  }

  const location = deriveServiceLocation(serviceZip);
  if (!location) return NextResponse.json({ error: 'That zip code was not recognized.' }, { status: 400 });
  if (!isInLaunchArea(serviceZip)) {
    return NextResponse.json({ error: OUT_OF_LAUNCH_AREA_MESSAGE }, { status: 403 });
  }

  const fullCategoryIds: string[] = [];
  for (const categoryId of categoryIds) {
    const open = await hasOpenCapacity(categoryId, location.city, location.state);
    if (!open) fullCategoryIds.push(categoryId);
  }
  const finalCategoryIds = categoryIds.filter((cid) => !fullCategoryIds.includes(cid));

  const profile = await prisma.proProfile.create({
    data: {
      userId: id,
      businessName,
      bio: `${businessName} — profile set up by a Repair Bee admin.`,
      serviceZip,
      serviceRadiusMiles,
      serviceCity: location.city,
      serviceState: location.state,
      verified: true,
    },
  });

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
  }

  after(() =>
    sendProWelcomeEmail({
      to: user.email,
      businessName,
      quotePriceDollars: QUOTE_PRICE_CENTS / 100,
      subscriptionPriceDollars: SUBSCRIPTION_PRICE_CENTS / 100,
    }),
  );

  return NextResponse.json({ id: profile.id, waitlistedCategoryNames });
}
