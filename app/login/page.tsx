import Image from 'next/image';
import { redirect } from 'next/navigation';
import React, { type JSX } from 'react';
import { KeyIcon } from '@heroicons/react/24/outline';

const ERROR_MESSAGES: Record<string, string> = {
  admin_required: 'Tu cuenta no tiene permisos de administrador.',
  invalid_state: 'La sesión de login expiró. Intentá nuevamente.',
  missing_code: 'Faltó el código de autorización al volver del SSO.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; logged_out?: string }>;
}): Promise<JSX.Element> {
  const params = await searchParams;
  const safeNext =
    params.next && params.next.startsWith('/') && !params.next.startsWith('//')
      ? params.next
      : null;
  const loginHref = safeNext
    ? `/api/auth/login?next=${encodeURIComponent(safeNext)}`
    : '/api/auth/login';

  if (!params.error && params.logged_out !== '1') {
    redirect(loginHref);
  }

  const errorText = params.error
    ? ERROR_MESSAGES[params.error] || params.error
    : null;
  const isLoggedOut = params.logged_out === '1' && !errorText;

  return (
    <div className="flex min-h-full flex-1 flex-col justify-center py-12 sm:px-6 lg:px-8 bg-green-950">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Image
          className="mx-auto h-24 w-auto"
          src="https://ezegatica.com/assets/images/logo-256.png"
          width={256}
          height={256}
          alt="Eze Gatica"
        />
        <h2 className="mt-6 text-center text-2xl font-bold leading-9 tracking-tight text-white">
          Dashboard
        </h2>
      </div>

      <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-[480px]">
        <div className="bg-gray-100 px-6 pb-8 pt-6 shadow sm:rounded-lg sm:px-12">
          {errorText && (
            <div className="mb-5 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {errorText}
            </div>
          )}

          {isLoggedOut && (
            <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              Sesión cerrada correctamente.
            </div>
          )}

          <div className="relative">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm font-medium leading-6">
              <span className="bg-gray-100 px-6 text-gray-900">
                Iniciar sesión con
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4">
            <a href={loginHref}>
              <button
                type="button"
                className="flex w-full items-center justify-center gap-3 rounded-md bg-black/90 px-3 py-2 text-white transition hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <KeyIcon className="h-5 w-5 text-white" />
                <span className="text-sm font-semibold leading-6">
                  Gati SSO (admin-only)
                </span>
              </button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
