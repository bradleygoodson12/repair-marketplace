import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';
import { Footer } from '@/components/footer';
import { Navbar } from '@/components/navbar';
import { Providers } from '@/components/providers';
import { siteUrl } from '@/lib/site';
import { cn } from '@/lib/utils';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
// Headlines/wordmark only (see tailwind.config.ts `font-display`) — body
// copy and UI stay on Inter.
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-display' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: 'Repair Bee | Home Repair Marketplace in Charleston, SC',
    template: '%s | Repair Bee',
  },
  description:
    'Find trusted, verified home repair pros in Charleston, SC and the Lowcountry — get free quotes, compare pros, and book with confidence.',
};

// Sitewide identity signals for search engines (Organization + WebSite),
// distinct from the per-page Service/LocalBusiness/FAQPage structured data
// added to individual pages below — real, existing facts only: legal name
// and governing state from the Terms of Service, the support email already
// used publicly in launch-area.ts, and the real favicon asset.
const organizationAndWebsiteJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'Repair Bee',
      legalName: 'Repair Bee LLC',
      url: siteUrl(),
      logo: `${siteUrl()}/icon.png`,
      email: 'admin@repairbee.io',
      areaServed: { '@type': 'City', name: 'Charleston, SC' },
    },
    {
      '@type': 'WebSite',
      name: 'Repair Bee',
      url: siteUrl(),
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn(inter.variable, spaceGrotesk.variable)}>
      <body>
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationAndWebsiteJsonLd) }}
        />
        <Providers>
          <Navbar />
          <main className="min-h-screen">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
