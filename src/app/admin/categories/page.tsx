import { Card, CardContent } from '@/components/ui/card';
import { prisma } from '@/lib/prisma';

export default async function AdminCategoriesPage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    include: {
      proProfiles: {
        include: { proProfile: { select: { verified: true, user: { select: { suspended: true } } } } },
      },
    },
  });

  const rows = categories
    .map((c) => {
      const total = c.proProfiles.length;
      const live = c.proProfiles.filter((pc) => pc.proProfile.verified && !pc.proProfile.user.suspended).length;
      return { id: c.id, name: c.name, icon: c.icon, autoApprovable: c.autoApprovable, total, live };
    })
    // Zero-live categories first (the ones that actually need recruiting),
    // then fewest-covered next, so the list reads as a priority order rather
    // than alphabetical noise.
    .sort((a, b) => a.live - b.live || a.total - b.total || a.name.localeCompare(b.name));

  const needsFilled = rows.filter((r) => r.live === 0);
  const covered = rows.filter((r) => r.live > 0);

  return (
    <div>
      <h2 className="mb-1 text-lg font-bold text-gray-900">Category coverage</h2>
      <p className="mb-4 text-sm text-gray-500">
        "Live" counts a verified, non-suspended pro in that category — the number that actually matters for whether
        a customer's request there gets seen. "Signed up" counts any pro profile that selected the category at all,
        verified or still pending review.
      </p>

      <div className="mb-6">
        <h3 className="mb-2 font-semibold text-gray-900">
          Needs filled — no live pro yet ({needsFilled.length})
        </h3>
        {needsFilled.length === 0 ? (
          <p className="text-sm text-gray-500">Every category has at least one live pro.</p>
        ) : (
          <Card>
            <CardContent className="flex flex-col gap-2">
              {needsFilled.map((r) => (
                <div key={r.id} className="flex items-center justify-between text-sm">
                  <span className="text-gray-900">
                    {r.icon} {r.name}
                    {!r.autoApprovable && (
                      <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                        manual review
                      </span>
                    )}
                  </span>
                  <span className="text-gray-500">
                    {r.total === 0 ? 'No signups at all' : `${r.total} signed up, 0 live`}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <div>
        <h3 className="mb-2 font-semibold text-gray-900">Covered — at least one live pro ({covered.length})</h3>
        <Card>
          <CardContent className="flex flex-col gap-2">
            {covered.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-sm">
                <span className="text-gray-900">
                  {r.icon} {r.name}
                </span>
                <span className="text-gray-500">
                  {r.live} live{r.total !== r.live ? ` (${r.total} signed up)` : ''}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
