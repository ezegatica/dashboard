import React from 'react';
import { requireAdmin } from '@gati/auth/nextjs';
import { createGatiAdminClient, gatiAuthConfig } from '@/lib/auth';
import AppsManager from './_components/AppsManager';

export const revalidate = 0;
export const preferredRegion = 'home';
export const dynamic = 'force-dynamic';

export default async function AppsPage() {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  const apps = await admin.listApps(session.accessToken).catch(() => []);

  return (
    <main>
      <AppsManager apps={apps} />
    </main>
  );
}
