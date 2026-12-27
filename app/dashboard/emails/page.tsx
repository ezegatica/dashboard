import React from 'react';
import { getAccessToken, requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import {
  listEmailLogs,
  listEmailTemplates,
  listMailerApiKeys,
  type MailerApiKeyRecord,
} from '@/lib/mailer';
import EmailsManager from './_components/EmailsManager';

export const dynamic = 'force-dynamic';

export default async function EmailsPage() {
  const session = await requireAdmin(gatiAuthConfig);
  const token = await getAccessToken(gatiAuthConfig);

  let initialLogs = {
    items: [],
    total: 0,
    metrics: {
      sent7d: 0,
      delivered7d: 0,
      failed7d: 0,
      intercepted7d: 0,
      deliveryRate: null,
    },
  } as Awaited<ReturnType<typeof listEmailLogs>>;
  let initialTemplates: Awaited<ReturnType<typeof listEmailTemplates>>['templates'] = [];
  let initialSenders: Record<string, string> = {};
  let initialKeys: MailerApiKeyRecord[] = [];

  if (token) {
    const [logsRes, templatesRes, keysRes] = await Promise.allSettled([
      listEmailLogs(token, { limit: 25, offset: 0 }),
      listEmailTemplates(token),
      listMailerApiKeys(token),
    ]);
    if (logsRes.status === 'fulfilled') initialLogs = logsRes.value;
    if (templatesRes.status === 'fulfilled') {
      initialTemplates = templatesRes.value.templates;
      initialSenders = templatesRes.value.senders;
    }
    if (keysRes.status === 'fulfilled') initialKeys = keysRes.value;
  }

  return (
    <EmailsManager
      initialItems={initialLogs.items}
      initialTotal={initialLogs.total}
      initialMetrics={initialLogs.metrics}
      initialTemplates={initialTemplates}
      initialSenders={initialSenders}
      initialKeys={initialKeys}
      defaultAdminEmail={session.user.email || ''}
    />
  );
}
