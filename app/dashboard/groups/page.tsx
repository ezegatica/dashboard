import { requireAdmin } from '@gati/auth/nextjs';
import { createGatiAdminClient, gatiAuthConfig } from '@/lib/auth';
import { listUserGroups } from '@/lib/auth-groups';
import GroupsManager from './_components/GroupsManager';

export const dynamic = 'force-dynamic';

export default async function GroupsPage() {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  const [groups, users] = await Promise.all([
    listUserGroups(session.accessToken),
    admin.listUsers(session.accessToken),
  ]);

  return (
    <main className="p-4 md:p-10 mx-auto max-w-7xl">
      <GroupsManager initialGroups={groups} users={users} />
    </main>
  );
}
