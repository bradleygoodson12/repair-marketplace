// Shared Tailwind class fragments for this dashboard's dark theme.
//
// These layer on top of the shared light-mode components in
// `@/components/ui` (Card, Button, Input, Badge, …) via `className`, which
// `cn()` merges with tailwind-merge so the later, dark-specific utility
// wins over the component's light-mode default. Nothing in `ui/` itself
// changes, so every other dashboard (customer, inspector, admin) and every
// public page keeps its existing light styling.
//
// Palette, matching the approved mockup: gray scale for structure, brand
// gold as the one accent (primary actions, links, "yours to act on"),
// amber as the one "needs attention" semantic, green as the one "good
// standing" semantic. Nothing else gets its own color.

export const darkCard = 'border-gray-800 bg-gray-900 shadow-none';
export const darkCardAccent = 'border-brand-400/40 bg-gray-900 shadow-none';

export const darkHeading = 'font-display text-white';
export const darkMuted = 'text-gray-400';
export const darkSubtleMuted = 'text-gray-500';

export const darkInput =
  'border-gray-700 bg-gray-950 text-gray-100 placeholder:text-gray-500 focus:border-brand-400 focus:ring-brand-400';

export const darkOutlineButton = 'border-gray-700 bg-transparent text-gray-100 hover:border-gray-500 hover:bg-white/5';
export const darkGhostButton = 'text-gray-300 hover:bg-white/5';
export const darkSecondaryButton = 'bg-gray-800 text-white hover:bg-gray-700';

// "Needs attention" chip — unread counts, "more info needed", a quote
// still sitting with the customer. The only place amber appears.
export const darkAmberBadge = 'border border-amber-400/30 bg-amber-400/10 text-amber-300';

// "Good standing" chip — active subscription, connected payouts, a
// completed checklist item. The only place green appears.
export const darkGreenBadge = 'border border-green-400/30 bg-green-400/10 text-green-300';

// Neutral status chip — a state label that isn't actionable (e.g. OPEN).
export const darkNeutralBadge = 'border border-gray-700 bg-gray-800 text-gray-300';

const AMBER_STATUSES = new Set(['PENDING', 'QUOTED']);
const GREEN_STATUSES = new Set(['ACCEPTED', 'APPROVED', 'COMPLETED', 'PAID']);

// Maps any `ui/Badge` status to the narrowed dark palette: amber only for
// "awaiting a decision", green only for "good outcome", gray for everything
// else (closed, cancelled, declined, scheduled, …) — no 4th or 5th hue.
export function darkBadgeClassFor(status: string): string {
  if (AMBER_STATUSES.has(status)) return darkAmberBadge;
  if (GREEN_STATUSES.has(status)) return darkGreenBadge;
  return darkNeutralBadge;
}
