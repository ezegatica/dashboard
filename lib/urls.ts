export const getShortenerURL = () => {
  switch (process.env.NEXT_PUBLIC_VERCEL_ENV) {
    case 'development':
    case 'preview':
    case 'production':
      return 'https://eze.net.ar';
    default:
      return 'http://127.0.0.1:8788';
  }
};

export const getAuthURL = () => {
  if (process.env.NEXT_PUBLIC_SSO_URL) {
    return process.env.NEXT_PUBLIC_SSO_URL;
  }
  switch (process.env.NEXT_PUBLIC_VERCEL_ENV) {
    case 'development':
    case 'preview':
    case 'production':
      return 'https://sso.eze.net.ar';
    default:
      return 'http://127.0.0.1:8787';
  }
};

export const getAuthUIURL = () => {
  if (process.env.NEXT_PUBLIC_SSO_UI_URL) {
    return process.env.NEXT_PUBLIC_SSO_UI_URL;
  }
  switch (process.env.NEXT_PUBLIC_VERCEL_ENV) {
    case 'development':
    case 'preview':
    case 'production':
      return 'https://sso.eze.net.ar';
    default:
      return 'http://localhost:5173';
  }
};

export const getQmpWorkerURL = () => {
  if (process.env.QMP_WORKER_URL) {
    return process.env.QMP_WORKER_URL.replace(/\/+$/, '');
  }
  return 'https://skyler.eze.net.ar';
};

export type ShortURL = {
  name: string;
  metadata: {
    count: number;
    created: string;
  };
};

export type RequestURL = {
  slug: string;
  url: string;
};
