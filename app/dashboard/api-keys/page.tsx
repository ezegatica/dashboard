import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { listApiKeys } from '@/lib/auth-apikeys';
import ApiKeysManager from './_components/ApiKeysManager';

export const dynamic = 'force-dynamic';

export default async function ApiKeysPage() {
  const session = await requireAdmin(gatiAuthConfig);
  const keys = await listApiKeys(session.accessToken);

  return (
    <main className="p-4 md:p-10 mx-auto max-w-7xl">
      <ApiKeysManager initialKeys={keys} />
    </main>
  );
}
