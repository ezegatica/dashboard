import { getQmpWorkerURL } from './urls';

export type QmpPushTarget = 'prod' | 'preview';

export interface QmpPushSubscriber {
  userId: string;
  email: string | null;
  cityName: string;
  cityCountry: string;
  hour: number;
  tzOffset: number;
  subscriptionsCount: number;
  lastSentDay: number | null;
}

export interface QmpPushSendResult {
  ok: boolean;
  userId: string;
  email: string | null;
  sent: number;
  removed: number;
  notification: {
    title: string;
    body: string;
    url: string;
  };
}

function parseErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'error' in body) {
    const err = (body as { error?: unknown }).error;
    if (typeof err === 'string' && err.trim()) return err;
  }
  return `Error del worker QMP (${status})`;
}

export async function listQmpPushSubscribers(
  token: string,
  target: QmpPushTarget = 'prod'
): Promise<QmpPushSubscriber[]> {
  const url = new URL(`${getQmpWorkerURL()}/api/admin/push/subscribers`);
  url.searchParams.set('target', target);

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => null)) as {
    subscribers?: QmpPushSubscriber[];
    error?: string;
  } | null;

  if (!res.ok) {
    throw new Error(parseErrorMessage(data, res.status));
  }

  return Array.isArray(data?.subscribers) ? data.subscribers : [];
}

export async function sendQmpPushToUser(
  token: string,
  input: {
    userId: string;
    title?: string;
    body?: string;
    target?: QmpPushTarget;
  }
): Promise<QmpPushSendResult> {
  const res = await fetch(`${getQmpWorkerURL()}/api/admin/push/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      userId: input.userId,
      title: input.title?.trim() || undefined,
      body: input.body?.trim() || undefined,
      target: input.target === 'preview' ? 'preview' : 'prod',
    }),
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => null)) as
    | (QmpPushSendResult & { error?: string })
    | null;

  if (!res.ok || !data) {
    throw new Error(parseErrorMessage(data, res.status));
  }

  return data;
}
