// Ambient gold glow + faint dot-grid texture for a dark marketing hero —
// shared across the homepage, pro signup, and how-it-works pages. Drop
// inside a `relative overflow-hidden` dark section; this renders only the
// background layers (z-indexed behind the section's own content).
export function HeroGlowBackground() {
  return (
    <>
      <div
        aria-hidden
        className="hero-glow-drift pointer-events-none absolute -right-44 -top-56 h-[620px] w-[620px] rounded-full blur-[10px]"
        style={{ background: 'radial-gradient(circle, rgba(240,180,41,0.22) 0%, rgba(240,180,41,0) 70%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-64 -left-40 h-[560px] w-[560px] rounded-full blur-[10px]"
        style={{ background: 'radial-gradient(circle, rgba(240,180,41,0.12) 0%, rgba(240,180,41,0) 70%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.055) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          maskImage: 'linear-gradient(to bottom, black, rgba(0,0,0,0.2) 70%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, black, rgba(0,0,0,0.2) 70%, transparent)',
        }}
      />
    </>
  );
}
