'use server';

import { revalidatePath } from 'next/cache';
import { getAccessToken, requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import {
  createMailerApiKey,
  getEmailLog,
  listEmailLogs,
  listEmailTemplates,
  listMailerApiKeys,
  retryEmailLog,
  revokeMailerApiKey,
  sendTestEmail,
  setEmailTemplateOverride,
  type CreateMailerApiKeyInput,
  type EmailLogDetail,
  type EmailLogsResponse,
  type EmailModeOverride,
  type EmailTemplatesResponse,
  type MailerApiKeyRecord,
  type MailerSendResult,
} from '@/lib/mailer';

async function getAdminToken(): Promise<string> {
  await requireAdmin(gatiAuthConfig);
  const token = await getAccessToken(gatiAuthConfig);
  if (!token) throw new Error('Sesión inválida');
  return token;
}

export async function listEmailLogsAction(filters: {
  limit?: number;
  offset?: number;
  status?: string;
  sourceApp?: string;
  templateId?: string;
  search?: string;
  onlyIssues?: boolean;
}): Promise<{ ok: true; data: EmailLogsResponse } | { ok: false; error: string }> {
  try {
    const token = await getAdminToken();
    const data = await listEmailLogs(token, filters);
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al listar mails' };
  }
}

export async function getEmailLogAction(
  id: string
): Promise<{ ok: true; data: EmailLogDetail } | { ok: false; error: string }> {
  try {
    const token = await getAdminToken();
    const data = await getEmailLog(token, id, true);
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al cargar detalle' };
  }
}

export async function retryEmailLogAction(
  id: string,
  forceSend = false
): Promise<{ ok: true; data: MailerSendResult } | { ok: false; error: string }> {
  try {
    const token = await getAdminToken();
    const data = await retryEmailLog(token, id, forceSend);
    revalidatePath('/dashboard/emails');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al reenviar mail' };
  }
}

export async function listEmailTemplatesAction(): Promise<
  { ok: true; data: EmailTemplatesResponse } | { ok: false; error: string }
> {
  try {
    const token = await getAdminToken();
    const data = await listEmailTemplates(token);
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al cargar templates' };
  }
}

export async function setEmailTemplateOverrideAction(
  templateId: string,
  modeOverride: EmailModeOverride
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const token = await getAdminToken();
    await setEmailTemplateOverride(token, templateId, modeOverride);
    revalidatePath('/dashboard/emails');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al guardar override' };
  }
}

export async function sendTestEmailAction(input: {
  templateId: string;
  variant?: string;
  to: string;
  mode: 'send' | 'sink';
}): Promise<{ ok: true; data: MailerSendResult } | { ok: false; error: string }> {
  try {
    const token = await getAdminToken();
    const data = await sendTestEmail(token, input);
    revalidatePath('/dashboard/emails');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al enviar prueba' };
  }
}

export async function listMailerApiKeysAction(): Promise<
  { ok: true; data: MailerApiKeyRecord[] } | { ok: false; error: string }
> {
  try {
    const token = await getAdminToken();
    const data = await listMailerApiKeys(token);
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al listar API keys' };
  }
}

export async function createMailerApiKeyAction(
  input: CreateMailerApiKeyInput
): Promise<{ ok: true; data: { record: MailerApiKeyRecord } } | { ok: false; error: string }> {
  try {
    const token = await getAdminToken();
    const data = await createMailerApiKey(token, input);
    revalidatePath('/dashboard/emails');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al crear API key' };
  }
}

export async function revokeMailerApiKeyAction(
  id: string
): Promise<{ ok: true; data: { revoked: true; id: string } } | { ok: false; error: string }> {
  try {
    const token = await getAdminToken();
    const data = await revokeMailerApiKey(token, id);
    revalidatePath('/dashboard/emails');
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error al revocar API key' };
  }
}
