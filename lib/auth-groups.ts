import { gatiAuthConfig } from './auth';

export interface UserGroupSummary {
  id: string;
  name: string;
  description: string | null;
  memberCount: number;
  createdAt: number;
}

export interface UserGroupMember {
  id: string;
  email: string;
  name: string | null;
  role: string;
  avatarType: string;
  avatarValue: string | null;
  addedAt: number;
}

export interface UserGroupDetail {
  id: string;
  name: string;
  description: string | null;
  createdAt: number;
  members: UserGroupMember[];
}

export interface AppGroupAssignment {
  id: string;
  name: string;
  description: string | null;
  envName: string;
}

function baseUrl(): string {
  return gatiAuthConfig.issuerUrl.replace(/\/+$/, '');
}

async function ssoFetch<T>(accessToken: string, path: string, init: RequestInit = {}): Promise<T> {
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

export async function listUserGroups(accessToken: string): Promise<UserGroupSummary[]> {
  const res = await ssoFetch<{ groups: UserGroupSummary[] }>(accessToken, '/api/groups');
  return res.groups;
}

export async function getUserGroup(accessToken: string, groupId: string): Promise<UserGroupDetail> {
  const res = await ssoFetch<{ group: UserGroupDetail }>(
    accessToken,
    `/api/groups/${encodeURIComponent(groupId)}`
  );
  return res.group;
}

export async function createUserGroup(
  accessToken: string,
  input: { name: string; description?: string | null }
): Promise<UserGroupSummary> {
  const res = await ssoFetch<{ group: UserGroupSummary }>(accessToken, '/api/groups', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.group;
}

export async function deleteUserGroup(accessToken: string, groupId: string): Promise<void> {
  await ssoFetch(accessToken, `/api/groups/${encodeURIComponent(groupId)}`, {
    method: 'DELETE',
  });
}

export async function addUserToGroup(
  accessToken: string,
  groupId: string,
  input: { userId?: string; email?: string }
): Promise<UserGroupDetail> {
  const res = await ssoFetch<{ group: UserGroupDetail }>(
    accessToken,
    `/api/groups/${encodeURIComponent(groupId)}/members`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
  return res.group;
}

export async function removeUserFromGroup(
  accessToken: string,
  groupId: string,
  userId: string
): Promise<UserGroupDetail> {
  const res = await ssoFetch<{ group: UserGroupDetail }>(
    accessToken,
    `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    }
  );
  return res.group;
}

export async function listAppGroups(
  accessToken: string,
  appId: string,
  envName?: string
): Promise<AppGroupAssignment[]> {
  let path = `/api/apps/${encodeURIComponent(appId)}/groups`;
  if (envName === '*') {
    path += '?env=*';
  } else if (envName) {
    path = `/api/apps/${encodeURIComponent(appId)}/environments/${encodeURIComponent(envName)}/groups`;
  }
  const res = await ssoFetch<{ groups: AppGroupAssignment[] }>(accessToken, path);
  return res.groups;
}

export async function setAppGroups(
  accessToken: string,
  appId: string,
  groupIds: string[],
  envName = '*'
): Promise<AppGroupAssignment[]> {
  const path =
    envName && envName !== '*'
      ? `/api/apps/${encodeURIComponent(appId)}/environments/${encodeURIComponent(envName)}/groups`
      : `/api/apps/${encodeURIComponent(appId)}/groups`;
  const res = await ssoFetch<{ groups: AppGroupAssignment[] }>(accessToken, path, {
    method: 'PUT',
    body: JSON.stringify({ groupIds, envName }),
  });
  return res.groups;
}
