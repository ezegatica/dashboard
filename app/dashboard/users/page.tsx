import React from 'react';
import { requireAdmin } from '@gati/auth/nextjs';
import { createGatiAdminClient, gatiAuthConfig } from '@/lib/auth';
import UsersTable from './_components/UsersTable';

export const revalidate = 0;
export const preferredRegion = 'home';
export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  const data = await admin.listUsers(session.accessToken).catch(() => []);

  return (
    <main>
      <UsersTable items={data} currentUserId={session.user.id} />
    </main>
  );
}
