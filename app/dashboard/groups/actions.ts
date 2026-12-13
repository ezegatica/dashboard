'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import {
  addUserToGroup,
  createUserGroup,
  deleteUserGroup,
  getUserGroup,
  removeUserFromGroup,
  type UserGroupDetail,
  type UserGroupSummary,
} from '@/lib/auth-groups';

export async function createGroupAction(input: {
  name: string;
  description?: string | null;
}): Promise<UserGroupSummary> {
  const session = await requireAdmin(gatiAuthConfig);
  const group = await createUserGroup(session.accessToken, input);
  revalidatePath('/dashboard/groups');
  return group;
}

export async function deleteGroupAction(groupId: string): Promise<void> {
  const session = await requireAdmin(gatiAuthConfig);
  await deleteUserGroup(session.accessToken, groupId);
  revalidatePath('/dashboard/groups');
}

export async function getGroupDetailAction(groupId: string): Promise<UserGroupDetail> {
  const session = await requireAdmin(gatiAuthConfig);
  return getUserGroup(session.accessToken, groupId);
}

export async function addGroupMemberAction(
  groupId: string,
  userId: string
): Promise<UserGroupDetail> {
  const session = await requireAdmin(gatiAuthConfig);
  const detail = await addUserToGroup(session.accessToken, groupId, { userId });
  revalidatePath('/dashboard/groups');
  return detail;
}

export async function removeGroupMemberAction(
  groupId: string,
  userId: string
): Promise<UserGroupDetail> {
  const session = await requireAdmin(gatiAuthConfig);
  const detail = await removeUserFromGroup(session.accessToken, groupId, userId);
  revalidatePath('/dashboard/groups');
  return detail;
}
