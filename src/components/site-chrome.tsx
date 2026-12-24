'use client';

import { usePathname } from 'next/navigation';

import { Footer } from '@/components/footer';
import { Navbar } from '@/components/navbar';

// /admin has its own dedicated shell (sidebar, header) and intentionally
// skips the public marketing nav/footer entirely -- previously every admin
// page rendered both, stacked on top of its own admin bar.
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return <>{children}</>;

  return (
    <>
      <Navbar />
      <main className="min-h-screen">{children}</main>
      <Footer />
    </>
  );
}
