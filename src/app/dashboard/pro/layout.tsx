// Dark theme scoped to the pro dashboard route tree only — the global
// Navbar/Footer are already dark, but the page content area defaults to
// white via `ui/Card` etc. elsewhere on the site, so this sets the dark
// page background for `/dashboard/pro` and its subpages without touching
// those shared components (customer/inspector/admin dashboards keep their
// existing light background).
export default function ProDashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-gray-950 text-gray-100">{children}</div>;
}
