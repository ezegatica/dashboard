import { NextApiRequest, NextApiResponse } from 'next';
import prisma from '@lib/prisma';
import { pickItemFields, requireAdminPagesApi } from '../../../../lib/pages-auth';
import { revalidatePath } from '../../../../lib/cache';
import { parsePositiveInt } from '../../../../lib/security';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (!(await requireAdminPagesApi(req, res))) return;

  const query = req.query;
  if (!query.id) {
    return res
      .status(400)
      .json({ error: 'Invalid ID, must be specified in query' });
  }

  const idString = Array.isArray(query.id) ? query.id.join('') : query.id;
  const id = parsePositiveInt(idString);
  if (id === null) {
    return res.status(400).json({ error: 'Invalid numeric ID' });
  }

  if (req.method === 'GET') {
    const item = await prisma.item.findUnique({
      where: {
        id
      }
    });
    if (!item) {
      return res.status(404).json({ error: 'Not found' });
    }
    return res.status(200).json(item);
  }
  if (req.method === 'PUT' || req.method === 'PATCH') {
    let data: Record<string, unknown>;
    try {
      data = pickItemFields((req.body || {}) as Record<string, unknown>, true);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid item payload',
      });
    }
    const item = await prisma.item.update({
      where: {
        id
      },
      data
    });
    await revalidatePath(item.slug).catch(() => undefined);
    return res.status(200).json(item);
  }
  if (req.method === 'DELETE') {
    const item = await prisma.item.delete({
      where: {
        id
      }
    });
    await revalidatePath(item.slug).catch(() => undefined);
    return res.status(200).json(item);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
