'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { createApiKey, revokeApiKey, type ApiKeyRecord } from '@/lib/auth-apikeys';

export async function createApiKeyAction(input: {
  name: string;
  expiresInDays?: number | null;
}): Promise<{ apiKey: string; record: ApiKeyRecord }> {
  const session = await requireAdmin(gatiAuthConfig);
  const res = await createApiKey(session.accessToken, input);
  revalidatePath('/dashboard/api-keys');
  return res;
}

export async function revokeApiKeyAction(id: string): Promise<void> {
  const session = await requireAdmin(gatiAuthConfig);
  await revokeApiKey(session.accessToken, id);
  revalidatePath('/dashboard/api-keys');
}
