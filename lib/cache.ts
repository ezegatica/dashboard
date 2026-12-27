'use server';
import { get } from '@vercel/edge-config';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from './auth';
import { assertSafeSlug } from './security';

async function getRevalidationSecret(): Promise<string> {
  const secret = await get('secret');
  const value = typeof secret === 'string' ? secret.trim() : '';
  if (!value) {
    throw new Error('Revalidation secret is not configured');
  }
  return value;
}

export const revalidateRoot = async () => {
  await requireAdmin(gatiAuthConfig);
  const secret = await getRevalidationSecret();
  const url = getVentasURL();
  console.info(`Revalidating root in ${url}`);

  const revalidateUrl = new URL(`${url}/api/revalidate`);
  revalidateUrl.searchParams.set('secret', secret);

  const res = await fetch(revalidateUrl.toString(), {
    method: 'POST',
    cache: 'no-store',
  });

  if (!res.ok) {
    console.error(`Failed to revalidate root (${res.status})`);
    throw new Error(`Failed to revalidate root (${res.status})`);
  }

  return { ok: true, status: res.status };
};

export const revalidatePath = async (path: string) => {
  await requireAdmin(gatiAuthConfig);
  const safeSlug = assertSafeSlug(path, 'slug');
  const secret = await getRevalidationSecret();
  const url = getVentasURL();
  console.info(`Revalidating path /p/${safeSlug} in ${url}`);

  const revalidateUrl = new URL(`${url}/api/revalidate`);
  revalidateUrl.searchParams.set('secret', secret);
  revalidateUrl.searchParams.set('path', `/p/${safeSlug}`);

  const res = await fetch(revalidateUrl.toString(), {
    method: 'POST',
    cache: 'no-store',
  });

  if (!res.ok) {
    console.error(`Failed to revalidate path (${res.status})`);
    throw new Error(`Failed to revalidate path (${res.status})`);
  }

  return { ok: true, status: res.status };
};

export async function revalidateAll() {
  await requireAdmin(gatiAuthConfig);
  const secret = await getRevalidationSecret();
  const url = getVentasURL();
  console.info(`Revalidating <ALL> in ${url}`);

  const revalidateUrl = new URL(`${url}/api/revalidate`);
  revalidateUrl.searchParams.set('secret', secret);
  revalidateUrl.searchParams.set('path', '/p/[slug]');

  const res = await fetch(revalidateUrl.toString(), {
    method: 'POST',
    cache: 'no-store',
  });

  if (!res.ok) {
    console.error(`Failed to revalidate all (${res.status})`);
    throw new Error(`Failed to revalidate all (${res.status})`);
  }

  return { ok: true, status: res.status };
}

const getVentasURL = () => {
  switch (process.env.NEXT_PUBLIC_VERCEL_ENV) {
    case 'development':
    case 'preview':
      return 'https://ventas.preview.ezegatica.com';
    case 'production':
      return 'https://ventas.ezegatica.com';
    default:
      return 'http://localhost:3000';
  }
};
