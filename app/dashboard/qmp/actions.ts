'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import {
  patchQmpEdgeConfig,
  type QmpConfigValues,
} from '@/lib/qmp-edge-config';

export async function updateQmpConfigAction(
  updates: Partial<QmpConfigValues>
): Promise<{ ok: true; config: QmpConfigValues } | { ok: false; error: string }> {
  try {
    await requireAdmin(gatiAuthConfig);
    const config = await patchQmpEdgeConfig(updates);
    revalidatePath('/dashboard/qmp');
    return { ok: true, config };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error al actualizar Edge Config',
    };
  }
}
