export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Appends -2, -3, ... to `base` until `exists` reports no collision. */
export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>): Promise<string> {
  const root = base || 'inspector';
  let slug = root;
  for (let suffix = 2; await exists(slug); suffix++) {
    slug = `${root}-${suffix}`;
  }
  return slug;
}
