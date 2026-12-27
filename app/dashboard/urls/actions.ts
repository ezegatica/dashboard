'use server';

import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { assertHttpUrl, assertSafeSlug } from '@/lib/security';
import { RequestURL, getShortenerURL } from '../../../lib/urls';

export async function createUrl(formData: RequestURL) {
  const session = await requireAdmin(gatiAuthConfig);
  const slug = assertSafeSlug(formData.slug, 'slug');
  const url = assertHttpUrl(formData.url, 'URL de destino');

  const res = await fetch(`${getShortenerURL()}/api/url`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.accessToken}`
    },
    body: JSON.stringify({ slug, url }),
    cache: 'no-store'
  });

  if (!res.ok) {
    throw new Error(`No se pudo crear la URL (${res.status})`);
  }
}

export async function deleteUrl(slug: string) {
  const session = await requireAdmin(gatiAuthConfig);
  const safeSlug = assertSafeSlug(slug, 'slug');

  const res = await fetch(`${getShortenerURL()}/api/url/${encodeURIComponent(safeSlug)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${session.accessToken}`
    },
    cache: 'no-store'
  });

  if (!res.ok) {
    throw new Error(`No se pudo eliminar la URL (${res.status})`);
  }
}
