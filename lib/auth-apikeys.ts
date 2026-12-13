import { gatiAuthConfig } from './auth';

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string;
  lastUsedAt: number | null;
  expiresAt: number | null;
  revoked: boolean;
  createdAt: number;
  ownerEmail: string | null;
}

function baseUrl(): string {
  return gatiAuthConfig.issuerUrl.replace(/\/+$/, '');
}

async function apiKeyFetch<T>(accessToken: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => null)) as { error?: string } | T | null;
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `SSO request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function listApiKeys(accessToken: string): Promise<ApiKeyRecord[]> {
  const res = await apiKeyFetch<{ keys: ApiKeyRecord[] }>(accessToken, '/api/api-keys');
  return res.keys;
}

export async function createApiKey(
  accessToken: string,
  input: { name: string; expiresInDays?: number | null }
): Promise<{ apiKey: string; record: ApiKeyRecord }> {
  return apiKeyFetch<{ apiKey: string; record: ApiKeyRecord }>(accessToken, '/api/api-keys', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function revokeApiKey(accessToken: string, id: string): Promise<void> {
  await apiKeyFetch(accessToken, `/api/api-keys/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
