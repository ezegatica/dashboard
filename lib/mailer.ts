import { getAuthURL } from './urls';

export type EmailLogStatus = 'sent' | 'failed' | 'intercepted' | 'redirected';
export type EmailModeOverride = 'default' | 'sink' | 'redirect' | 'disabled';

export interface EmailLogSummary {
  id: string;
  createdAt: number;
  sourceApp: string;
  environment: string;
  templateId: string;
  templateVersion: number;
  senderId: string;
  fromAddress: string;
  originalTo: string;
  actualTo: string;
  subject: string;
  status: EmailLogStatus;
  deliveryStatus: string | null;
  deliveryUpdatedAt: number | null;
  resendId: string | null;
  errorMessage: string | null;
  retryOfId: string | null;
  allowRetry: boolean;
}

export interface EmailLogDetail extends EmailLogSummary {
  paramsJson: string;
  htmlBody: string | null;
  textBody: string | null;
  resendLiveStatus?: {
    lastEvent: string | null;
    createdAt: string | null;
    error?: string;
  } | null;
}

export interface EmailMetrics7d {
  sent7d: number;
  delivered7d: number;
  failed7d: number;
  intercepted7d: number;
  deliveryRate: number | null;
}

export interface EmailLogsResponse {
  items: EmailLogSummary[];
  total: number;
  metrics: EmailMetrics7d;
}

export interface EmailTemplateInfo {
  id: string;
  name: string;
  description: string;
  defaultSender: string;
  defaultSenderAddress: string;
  defaultPreviewMode: 'sink' | 'redirect' | 'send';
  modeOverride: EmailModeOverride;
  sensitive: boolean;
  allowRetry: boolean;
  latestVersion: number;
  versions: number[];
  variants: Array<{ key: string; label: string }>;
}

export interface EmailTemplatesResponse {
  senders: Record<string, string>;
  templates: EmailTemplateInfo[];
}

export interface MailerSendResult {
  ok: boolean;
  logId: string;
  status: EmailLogStatus;
  resendId?: string;
  error?: string;
}

function parseErrorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'error' in body) {
    const err = (body as { error?: unknown }).error;
    if (typeof err === 'string' && err.trim()) return err;
  }
  return `Error del servicio de mails (${status})`;
}

export async function listEmailLogs(
  token: string,
  filters: {
    limit?: number;
    offset?: number;
    status?: string;
    sourceApp?: string;
    templateId?: string;
    search?: string;
    onlyIssues?: boolean;
  } = {}
): Promise<EmailLogsResponse> {
  const url = new URL(`${getAuthURL()}/api/admin/emails`);
  if (filters.limit != null) url.searchParams.set('limit', String(filters.limit));
  if (filters.offset != null) url.searchParams.set('offset', String(filters.offset));
  if (filters.status) url.searchParams.set('status', filters.status);
  if (filters.sourceApp) url.searchParams.set('sourceApp', filters.sourceApp);
  if (filters.templateId) url.searchParams.set('templateId', filters.templateId);
  if (filters.search) url.searchParams.set('search', filters.search);
  if (filters.onlyIssues) url.searchParams.set('onlyIssues', 'true');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => null)) as
    | (EmailLogsResponse & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(parseErrorMessage(data, res.status));
  }
  return data;
}

export async function getEmailLog(
  token: string,
  id: string,
  includeResendStatus = true
): Promise<EmailLogDetail> {
  const url = new URL(
    `${getAuthURL()}/api/admin/emails/${encodeURIComponent(id)}`
  );
  url.searchParams.set('includeResendStatus', includeResendStatus ? 'true' : 'false');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => null)) as
    | (EmailLogDetail & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(parseErrorMessage(data, res.status));
  }
  return data;
}

export async function retryEmailLog(
  token: string,
  id: string,
  forceSend = false
): Promise<MailerSendResult> {
  const res = await fetch(
    `${getAuthURL()}/api/admin/emails/${encodeURIComponent(id)}/retry`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ forceSend }),
      cache: 'no-store',
    }
  );
  const data = (await res.json().catch(() => null)) as
    | (MailerSendResult & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(parseErrorMessage(data, res.status));
  }
  return data;
}

export async function listEmailTemplates(
  token: string
): Promise<EmailTemplatesResponse> {
  const res = await fetch(`${getAuthURL()}/api/admin/emails/templates`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => null)) as
    | (EmailTemplatesResponse & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(parseErrorMessage(data, res.status));
  }
  return data;
}

export async function setEmailTemplateOverride(
  token: string,
  templateId: string,
  modeOverride: EmailModeOverride
): Promise<{ ok: boolean; templateId: string; modeOverride: EmailModeOverride }> {
  const res = await fetch(
    `${getAuthURL()}/api/admin/emails/templates/${encodeURIComponent(templateId)}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ modeOverride }),
      cache: 'no-store',
    }
  );
  const data = (await res.json().catch(() => null)) as
    | { ok: boolean; templateId: string; modeOverride: EmailModeOverride; error?: string }
    | null;
  if (!res.ok || !data) {
    throw new Error(parseErrorMessage(data, res.status));
  }
  return data;
}

export async function sendTestEmail(
  token: string,
  input: {
    templateId: string;
    variant?: string;
    to: string;
    mode?: 'send' | 'sink';
  }
): Promise<MailerSendResult> {
  const res = await fetch(`${getAuthURL()}/api/admin/emails/test`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => null)) as
    | (MailerSendResult & { error?: string })
    | null;
  if (!res.ok || !data) {
    throw new Error(parseErrorMessage(data, res.status));
  }
  return data;
}
