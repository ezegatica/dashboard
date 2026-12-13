'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@gati/auth/nextjs';
import type { GatiWhitelistEntry, UpsertAppInput } from '@gati/auth';
import { createGatiAdminClient, gatiAuthConfig } from '@/lib/auth';
import {
  listAppGroups,
  listUserGroups,
  setAppGroups,
  type AppGroupAssignment,
  type UserGroupSummary,
} from '@/lib/auth-groups';

export async function saveAppAction(
  mode: 'create' | 'edit',
  input: UpsertAppInput & { id: string }
) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  if (mode === 'create') {
    await admin.createApp(session.accessToken, input);
  } else {
    await admin.updateApp(session.accessToken, input.id, input);
  }
  revalidatePath('/dashboard/apps');
}

export async function deleteAppAction(appId: string) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.deleteApp(session.accessToken, appId);
  revalidatePath('/dashboard/apps');
}

export async function listWhitelistAction(appId: string): Promise<GatiWhitelistEntry[]> {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  const res = await admin.listAppWhitelist(session.accessToken, appId);
  return res.entries;
}

export async function addWhitelistAction(
  appId: string,
  emails: string[]
): Promise<GatiWhitelistEntry[]> {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  const res = await admin.addAppWhitelist(session.accessToken, appId, emails);
  return res.entries;
}

export async function removeWhitelistAction(
  appId: string,
  email: string
): Promise<GatiWhitelistEntry[]> {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  const res = await admin.removeAppWhitelist(session.accessToken, appId, email);
  return res.entries;
}

export async function listAllGroupsAction(): Promise<UserGroupSummary[]> {
  const session = await requireAdmin(gatiAuthConfig);
  return listUserGroups(session.accessToken);
}

export async function listAppGroupsAction(
  appId: string,
  envName?: string
): Promise<AppGroupAssignment[]> {
  const session = await requireAdmin(gatiAuthConfig);
  return listAppGroups(session.accessToken, appId, envName);
}

export async function setAppGroupsAction(
  appId: string,
  groupIds: string[],
  envName = '*'
): Promise<AppGroupAssignment[]> {
  const session = await requireAdmin(gatiAuthConfig);
  const res = await setAppGroups(session.accessToken, appId, groupIds, envName);
  revalidatePath('/dashboard/apps');
  return res;
}
