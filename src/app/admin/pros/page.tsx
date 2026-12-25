import { prisma } from '@/lib/prisma';

import { ProsTable } from './pros-table';

export default async function AdminProsPage() {
  const [pros, categories] = await Promise.all([
    prisma.proProfile.findMany({
      include: { user: true, categories: { include: { category: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
  ]);

  const rows = pros.map((pro) => ({
    id: pro.id,
    businessName: pro.businessName,
    verified: pro.verified,
    isLicensed: pro.isLicensed,
    isInsured: pro.isInsured,
    email: pro.user.email,
    phone: pro.user.phone,
    serviceZip: pro.serviceZip,
    categoryNames: pro.categories.map((c) => c.category.name),
    categoryIds: pro.categories.map((c) => c.categoryId),
    licenseNumber: pro.licenseNumber,
    billingMode: pro.billingMode,
    subscriptionStatus: pro.subscriptionStatus,
    avgRating: pro.avgRating,
    reviewCount: pro.reviewCount,
    licenseDocumentUrls: pro.licenseDocumentUrls,
    bio: pro.bio,
    yearsExperience: pro.yearsExperience,
    hourlyRateCents: pro.hourlyRateCents,
    serviceRadiusMiles: pro.serviceRadiusMiles,
  }));

  return (
    <div>
      <h2 className="mb-4 text-lg font-bold text-gray-900">Pros ({pros.length})</h2>
      <ProsTable pros={rows} categories={categories} />
    </div>
  );
}
