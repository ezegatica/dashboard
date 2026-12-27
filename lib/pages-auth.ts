import type { NextApiRequest, NextApiResponse } from 'next';
import { GatiAuthClient } from '@gati/auth';
import { gatiAuthConfig } from './auth';
import { assertBoundedString, assertHttpUrl, assertSafeSlug } from './security';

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
  if (!partial || body.slug !== undefined) {
    data.slug = assertSafeSlug(body.slug, 'slug');
  }
  if (!partial || body.nombre !== undefined) {
    data.nombre = assertBoundedString(body.nombre, 'nombre', 200);
  }
  if (!partial || body.descripcion !== undefined) {
    data.descripcion = assertBoundedString(body.descripcion, 'descripcion', 5000);
  }
  if (!partial || body.short_descripcion !== undefined) {
    data.short_descripcion = assertBoundedString(
      body.short_descripcion,
      'short_descripcion',
      500
    );
  }
  if (!partial || body.precio !== undefined) {
    const precio = Number(body.precio);
    if (!Number.isFinite(precio) || precio < 0 || precio > 1_000_000_000) {
      throw new Error('precio inválido');
    }
    data.precio = precio;
  }
  if (body.vendido !== undefined) {
    data.vendido = Boolean(body.vendido);
  }
  if (body.imagen !== undefined) {
    if (!Array.isArray(body.imagen)) {
      throw new Error('imagen debe ser una lista de URLs');
    }
    const cleaned = body.imagen
      .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
      .filter(Boolean);
    if (cleaned.length > 20) {
      throw new Error('imagen no puede superar 20 URLs');
    }
    data.imagen = cleaned.map((url) => assertHttpUrl(url, 'URL de imagen'));
  }
  return data;
}
