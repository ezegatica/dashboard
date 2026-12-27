'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { fetchToken, uploadImages } from './api';

export async function uploadImagesAction(
  formData: FormData
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    await requireAdmin(gatiAuthConfig);
    const files = formData
      .getAll('files')
      .filter((entry): entry is File => entry instanceof File);
    if (files.length === 0) {
      return { ok: false, error: 'No se seleccionaron imágenes' };
    }

    const { token } = await fetchToken();
    await uploadImages(token, files);
    revalidatePath('/dashboard/images');
    return { ok: true, count: files.length };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error al subir imágenes',
    };
  }
}
