import { Datalists } from '@/components/forms';
import { Sidebar, TabBar } from '@/components/nav';
import { Toaster } from '@/components/toaster';
import { api } from '@/lib/api';
import type { Overview, Profile } from '@/lib/types';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [profile, overview] = await Promise.all([
    api.get<Profile>('/auth/me'),
    api.get<Overview>('/analytics/overview'),
  ]);
  const toDo = overview.workOrders.pending + overview.workOrders.inProgress;

  return (
    <Toaster>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-white"
      >
        Aller au contenu
      </a>
      <div className="flex min-h-screen">
        <Sidebar company={profile.tenantName} badge={toDo} />
        <main id="contenu" className="min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
      <TabBar badge={toDo} />
      <Datalists />
    </Toaster>
  );
}
