import { NextApiRequest, NextApiResponse } from 'next';
import prisma from '@lib/prisma';
import { pickItemFields, requireAdminPagesApi } from '../../../lib/pages-auth';
import { revalidatePath } from '../../../lib/cache';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (!(await requireAdminPagesApi(req, res))) return;

  if (req.method === 'GET') {
    const items = await prisma.item.findMany({ take: 500 });
    return res.status(200).json(items);
  }

  if (req.method === 'POST') {
    let data: {
      slug: string;
      nombre: string;
      descripcion: string;
      short_descripcion: string;
      precio: number;
      vendido?: boolean;
      imagen?: string[];
    };
    try {
      data = pickItemFields((req.body || {}) as Record<string, unknown>, false) as typeof data;
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid item payload',
      });
    }
    const item = await prisma.item.create({ data });
    await revalidatePath(item.slug).catch(() => undefined);
    return res.status(200).json(item);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
