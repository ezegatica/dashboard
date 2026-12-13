'use server';

import { getAccessToken, requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { RequestURL, getShortenerURL } from '../../../lib/urls';

export async function createUrl(formData: RequestURL) {
  await requireAdmin(gatiAuthConfig);
  const token = await getAccessToken(gatiAuthConfig);
  await fetch(`${getShortenerURL()}/api/url`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token || ''}`
    },
    body: JSON.stringify(formData)
  });
}

export async function deleteUrl(slug: string) {
  await requireAdmin(gatiAuthConfig);
  const token = await getAccessToken(gatiAuthConfig);
  await fetch(`${getShortenerURL()}/api/url/${slug}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token || ''}`
    }
  });
}
