'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@gati/auth/nextjs';
import type { UserRole } from '@gati/auth';
import { createGatiAdminClient, gatiAuthConfig } from '@/lib/auth';

export async function changeUserRoleAction(userId: string, role: UserRole) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.changeUserRole(session.accessToken, userId, role);
  revalidatePath('/dashboard/users');
}

export async function verifyUserAction(userId: string) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.verifyUser(session.accessToken, userId);
  revalidatePath('/dashboard/users');
}

export async function unverifyUserAction(userId: string) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.unverifyUser(session.accessToken, userId);
  revalidatePath('/dashboard/users');
}

export async function revokeUserSessionsAction(userId: string) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.revokeUserSessions(session.accessToken, userId);
  revalidatePath('/dashboard/users');
}

export async function setUserDisabledAction(userId: string, disabled: boolean) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.setUserDisabled(session.accessToken, userId, disabled);
  revalidatePath('/dashboard/users');
}

export async function disableUser2FAAction(userId: string) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.disableUser2FA(session.accessToken, userId);
  revalidatePath('/dashboard/users');
}

export async function deleteUserAction(userId: string) {
  const session = await requireAdmin(gatiAuthConfig);
  const admin = createGatiAdminClient();
  await admin.deleteUser(session.accessToken, userId);
  revalidatePath('/dashboard/users');
}
