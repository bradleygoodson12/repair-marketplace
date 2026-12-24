import { redirect } from 'next/navigation';

import { NotificationBell } from '@/components/notification-bell';
import { getAdminSession } from '@/lib/admin';

import { AdminSidebar } from './admin-sidebar';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getAdminSession();
  if (!session) redirect('/');

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 md:flex-row">
      <AdminSidebar name={session.user.name ?? session.user.email ?? 'Admin'} />
      <div className="min-w-0 flex-1">
        <div className="hidden items-center justify-end bg-gray-950 px-6 py-2.5 md:flex">
          <NotificationBell />
        </div>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <h1 className="sr-only">Repair Bee Admin</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
