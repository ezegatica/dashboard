import React from 'react';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { getAuthStats } from '@/lib/auth-stats';
import DashboardAnalytics from './_components/DashboardAnalytics';

export const revalidate = 0;
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const session = await requireAdmin(gatiAuthConfig);
  const initialStats = await getAuthStats(session.accessToken, '30d').catch(
    () => null
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {initialStats ? (
        <DashboardAnalytics initialStats={initialStats} />
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          No se pudieron cargar las estadísticas de Gati Auth. Verificá que{' '}
          <code>auth-2</code> esté desplegado con la migración{' '}
          <code>0008_auth_events.sql</code>.
        </div>
      )}
    </main>
  );
}
