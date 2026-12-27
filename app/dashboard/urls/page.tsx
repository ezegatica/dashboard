import React from 'react';
import UrlsTable from './_components/UrlTable';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { ShortURL, getShortenerURL } from '../../../lib/urls';

export const revalidate = 0;
export const preferredRegion = 'home';
export const dynamic = 'force-dynamic';

export default async function UrlsPage() {
  const session = await requireAdmin(gatiAuthConfig);
  const url = getShortenerURL();
  const items = await fetch(`${url}/api/url`, {
    headers: {
      Authorization: `Bearer ${session.accessToken}`
    },
    cache: 'no-store',
    next: {
      revalidate: 0
    }
  });
  const data = items.ok ? ((await items.json()) as ShortURL[]) : [];
  return (
    <main>
      <UrlsTable items={data} />
    </main>
  );
}
