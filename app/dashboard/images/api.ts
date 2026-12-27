import { Files } from './types';

const ALLOWED_IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MAX_FILES_PER_UPLOAD = 10;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const fetchToken = async (): Promise<{ token: string }> => {
  const clientId = process.env.SIRV_API_CLIENT_ID;
  const clientSecret = process.env.SIRV_API_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('SIRV_API_CLIENT_ID and SIRV_API_CLIENT_SECRET must be defined');
  }
  const data = await fetch('https://api.sirv.com/v2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'max-age=60',
    },
    body: JSON.stringify({
      clientId,
      clientSecret,
    }),
    cache: 'no-store',
  });
  if (!data.ok) {
    throw new Error(`Sirv auth failed (${data.status})`);
  }
  return data.json();
};

export const fetchImages = async (token: string): Promise<Files> => {
  const response = await fetch(
    'https://api.sirv.com/v2/files/readdir?dirname=%2Fimg',
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
    }
  );
  if (!response.ok) {
    throw new Error(`Failed to list images (${response.status})`);
  }
  return response.json();
};

export const uploadImages = async (token: string, files: File[]): Promise<void> => {
  if (files.length === 0) {
    throw new Error('No se seleccionaron imágenes');
  }
  if (files.length > MAX_FILES_PER_UPLOAD) {
    throw new Error(`Máximo ${MAX_FILES_PER_UPLOAD} imágenes por carga`);
  }

  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const timePart = now.toISOString().slice(11, 16).replace(/:/g, '');

  const generateRandomName = (ext: string): string => {
    const letter = String.fromCharCode(
      97 + Math.floor(Math.random() * 26) + (Math.random() > 0.5 ? 0 : -32)
    );
    return `${datePart}-${timePart}${letter}.${ext}`;
  };

  const uploads: Array<{ file: File; filename: string; contentType: string }> = [];
  const namesSet = new Set<string>();

  for (const file of files) {
    const ext = ALLOWED_IMAGE_EXTENSIONS[file.type];
    if (!ext) {
      throw new Error(`Tipo de archivo no permitido: ${file.type || 'desconocido'}`);
    }
    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      throw new Error('Cada imagen debe pesar menos de 10 MB');
    }

    let name: string;
    do {
      name = generateRandomName(ext);
    } while (namesSet.has(name));
    namesSet.add(name);
    uploads.push({ file, filename: name, contentType: file.type });
  }

  await Promise.all(
    uploads.map(async ({ file, filename, contentType }) => {
      const filenameEncoded = encodeURIComponent(`/img/${filename}`);
      const res = await fetch(
        `https://api.sirv.com/v2/files/upload?filename=${filenameEncoded}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': contentType,
          },
          body: file,
        }
      );
      if (!res.ok) {
        throw new Error(`Error al subir imagen (${res.status})`);
      }
    })
  );
};
