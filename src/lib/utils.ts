import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

// A quote's price as either one amount or, when priceMaxCents is set, a
// "low–high" range — the one place this formatting lives so every quote
// display (quote cards, dashboards, emails, the CSV recap) renders a range
// the same way.
export function formatQuoteAmount(priceCents: number, priceMaxCents?: number | null): string {
  if (priceMaxCents && priceMaxCents > priceCents) {
    return `${formatCents(priceCents)}–${formatCents(priceMaxCents)}`;
  }
  return formatCents(priceCents);
}

// The inverse of formatQuoteAmount: lets a pro type a single price ("200",
// "$200") or a range ("200-400", "200 to 400", "$200–$400") into one
// free-text field, instead of picking a pricing mode first and getting a
// second input only for a range. Returns null for anything that doesn't
// parse to one or two positive numbers (with the second greater than the
// first, for a range), so the caller can show a plain validation message.
export function parsePriceInput(raw: string): { priceCents: number; priceMaxCents: number | null } | null {
  const cleaned = raw.replace(/\$/g, '').trim();
  // A leading hyphen/dash means a negative number, not an empty low end of a
  // range -- without this check it would otherwise vanish in the split below
  // and "-50" would silently parse as the price 50.
  if (/^[-–—]/.test(cleaned)) return null;

  const parts = cleaned
    .split(/\s*(?:-|–|—|\bto\b)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 1) {
    const price = parseFloat(parts[0]);
    if (!Number.isFinite(price) || price <= 0) return null;
    return { priceCents: Math.round(price * 100), priceMaxCents: null };
  }

  if (parts.length === 2) {
    const low = parseFloat(parts[0]);
    const high = parseFloat(parts[1]);
    if (!Number.isFinite(low) || !Number.isFinite(high) || low <= 0 || high <= low) return null;
    return { priceCents: Math.round(low * 100), priceMaxCents: Math.round(high * 100) };
  }

  return null;
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// Validates a `redirect` query param before using it to navigate — must be
// an internal, single-leading-slash path. Rejects protocol-relative URLs
// ("//evil.com"), backslash tricks some browsers treat as protocol-relative
// ("/\evil.com"), and absolute URLs, so a crafted link can't redirect a
// login/signup flow off-site.
export function sanitizeRedirectPath(path: string | null | undefined): string | null {
  if (!path) return null;
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) return null;
  return path;
}
