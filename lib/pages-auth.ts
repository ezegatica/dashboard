import type { NextApiRequest, NextApiResponse } from 'next';
import { GatiAuthClient } from '@gati/auth';
import { gatiAuthConfig } from './auth';

function extractAccessToken(req: NextApiRequest): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const prefix = gatiAuthConfig.cookiePrefix || 'gati';
  const cookieToken = req.cookies?.[`${prefix}_access`];
  return typeof cookieToken === 'string' && cookieToken ? cookieToken : null;
}

export async function requireAdminPagesApi(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<boolean> {
  const token = extractAccessToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return false;
  }
  const client = new GatiAuthClient(gatiAuthConfig);
  const verified = await client.verifyAccessToken(token, { requireAdmin: true });
  if (!verified.valid || !verified.user) {
    res.status(403).json({ error: 'Admin access required' });
    return false;
  }
  return true;
}

export function pickItemFields(body: Record<string, unknown>, partial = false) {
  const data: Record<string, unknown> = {};
  if (!partial || body.slug !== undefined) data.slug = String(body.slug ?? '');
  if (!partial || body.nombre !== undefined) data.nombre = String(body.nombre ?? '');
  if (!partial || body.descripcion !== undefined) data.descripcion = String(body.descripcion ?? '');
  if (!partial || body.short_descripcion !== undefined) {
    data.short_descripcion = String(body.short_descripcion ?? '');
  }
  if (!partial || body.precio !== undefined) data.precio = Number(body.precio ?? 0);
  if (body.vendido !== undefined) data.vendido = Boolean(body.vendido);
  if (Array.isArray(body.imagen)) data.imagen = body.imagen.map(String);
  return data;
}
