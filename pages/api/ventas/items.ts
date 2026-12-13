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
    const items = await prisma.item.findMany();
    if (!items) {
      return res.status(404).json({ error: 'Not found' });
    }
    return res.status(200).json(items);
  }

  if (req.method === 'POST') {
    const data = pickItemFields((req.body || {}) as Record<string, unknown>, false) as {
      slug: string;
      nombre: string;
      descripcion: string;
      short_descripcion: string;
      precio: number;
      vendido?: boolean;
      imagen?: string[];
    };
    const item = await prisma.item.create({ data });
    await revalidatePath(item.slug);
    return res.status(200).json(item);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
