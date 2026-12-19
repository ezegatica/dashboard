'use server';

import { revalidatePath } from 'next/cache';
import { getAccessToken, requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import {
  patchQmpEdgeConfig,
  type QmpConfigValues,
} from '@/lib/qmp-edge-config';
import {
  listQmpPushSubscribers,
  sendQmpPushToUser,
  type QmpPushSendResult,
  type QmpPushSubscriber,
  type QmpPushTarget,
} from '@/lib/qmp-push';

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

export async function getQmpPushSubscribersAction(
  target: QmpPushTarget = 'prod'
): Promise<
  { ok: true; subscribers: QmpPushSubscriber[] } | { ok: false; error: string }
> {
  try {
    await requireAdmin(gatiAuthConfig);
    const token = await getAccessToken(gatiAuthConfig);
    if (!token) {
      return { ok: false, error: 'Sesión inválida' };
    }
    const subscribers = await listQmpPushSubscribers(token, target);
    return { ok: true, subscribers };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Error al cargar suscriptores push',
    };
  }
}

export async function sendQmpUserPushAction(input: {
  userId: string;
  title?: string;
  body?: string;
  target?: QmpPushTarget;
}): Promise<{ ok: true; result: QmpPushSendResult } | { ok: false; error: string }> {
  try {
    await requireAdmin(gatiAuthConfig);
    const token = await getAccessToken(gatiAuthConfig);
    if (!token) {
      return { ok: false, error: 'Sesión inválida' };
    }
    const result = await sendQmpPushToUser(token, input);
    return { ok: true, result };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : 'Error al enviar notificación push',
    };
  }
}
