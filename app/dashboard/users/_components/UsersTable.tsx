'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { GatiAdminUser } from '@gati/auth';
import { useRouter } from 'next/navigation';
import {
  changeUserRoleAction,
  deleteUserAction,
  disableUser2FAAction,
  revokeUserSessionsAction,
  setUserDisabledAction,
  unverifyUserAction,
  verifyUserAction,
} from '../actions';

export default function UsersTable({
  items,
  currentUserId,
}: {
  items: GatiAdminUser[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedUser, setSelectedUser] = useState<GatiAdminUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRole, setConfirmRole] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);
  const [confirmDeleteEmail, setConfirmDeleteEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      item =>
        item.email.toLowerCase().includes(q) ||
        (item.displayName && item.displayName.toLowerCase().includes(q)) ||
        item.role.toLowerCase().includes(q) ||
        item.loginMethod.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [search, pageSize]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const startIndex = (safePage - 1) * pageSize;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + pageSize);
  const showingFrom = filteredItems.length === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + pageSize, filteredItems.length);

  function openManage(user: GatiAdminUser) {
    setSelectedUser(user);
    setConfirmRole(false);
    setConfirmDisable(false);
    setConfirmDeleteEmail('');
    setError(null);
  }

  async function runAction(fn: () => Promise<void>, closeAfter = false) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
      if (closeAfter) {
        setSelectedUser(null);
      } else {
        setConfirmRole(false);
        setConfirmDisable(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error ejecutando operación');
    } finally {
      setBusy(false);
    }
  }

  const isSelf = selectedUser ? selectedUser.id === currentUserId : false;

  return (
    <div className="px-4 sm:px-6 lg:px-8 mt-6 max-w-7xl mx-auto">
      <div className="sm:flex sm:items-center sm:justify-between gap-4">
        <div className="sm:flex-auto">
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-semibold leading-6 text-gray-900">
              Usuarios SSO
            </h1>
            <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-800 ring-1 ring-inset ring-gray-200">
              {items.length} {items.length === 1 ? 'usuario' : 'usuarios'}
            </span>
          </div>
          <p className="mt-1 text-sm text-gray-600">
            Administración de roles, verificación de correo, 2FA, passkeys, estado de cuenta y sesiones activas.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por email, nombre, rol o método..."
            className="block w-full rounded-md border-0 py-1.5 pl-3 pr-8 text-sm text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-gray-900"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-gray-400 hover:text-gray-700"
            >
              ×
            </button>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-end text-xs text-gray-600">
          <span>
            {search.trim()
              ? `${filteredItems.length} de ${items.length} coincidencia${filteredItems.length === 1 ? '' : 's'}`
              : `Mostrando ${showingFrom}–${showingTo} de ${filteredItems.length}`}
          </span>
          <label className="flex items-center gap-1.5">
            <span>Por página:</span>
            <select
              value={pageSize}
              onChange={e => setPageSize(Number(e.target.value))}
              className="rounded-md border-0 py-1 pl-2 pr-7 text-xs text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-gray-900"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-lg bg-white shadow ring-1 ring-black/5">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Usuario
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Rol
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Estado
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Métodos & Seguridad
                </th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Sesiones
                </th>
                <th className="py-3.5 pl-3 pr-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-gray-500"
                  >
                    {search.trim()
                      ? `No se encontraron usuarios que coincidan con "${search.trim()}".`
                      : 'No hay usuarios registrados.'}
                  </td>
                </tr>
              ) : (
                paginatedItems.map(item => {
                const isMe = item.id === currentUserId;
                return (
                  <tr key={item.id} className={item.isDisabled ? 'bg-red-50/40' : undefined}>
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm">
                      <div className="flex items-center gap-3">
                        {item.avatarType === 'emoji' ? (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-lg">
                            {item.avatarValue || '🚀'}
                          </div>
                        ) : item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.email}
                            className="h-9 w-9 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-900 text-xs font-semibold text-white">
                            {item.email[0]?.toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5 font-medium text-gray-900">
                            <span>{item.displayName || item.email}</span>
                            {isMe && (
                              <span className="inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
                                yo
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500">{item.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          item.role === 'admin'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {item.role}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-xs space-y-1">
                      <div>
                        {item.emailVerified ? (
                          <span className="text-emerald-700 font-medium">Verificado</span>
                        ) : (
                          <span className="text-amber-700 font-medium">Sin verificar</span>
                        )}
                      </div>
                      {item.isDisabled && (
                        <div>
                          <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-800">
                            Deshabilitada
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-xs text-gray-600">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded bg-gray-100 px-1.5 py-0.5">
                          {item.loginMethod}
                        </span>
                        {item.totpEnabled && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-indigo-800">
                            2FA
                          </span>
                        )}
                        {item.passkeysCount > 0 && (
                          <span className="rounded bg-purple-100 px-1.5 py-0.5 text-purple-800">
                            {item.passkeysCount} passkey(s)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-600">
                      {item.activeSessions}
                    </td>
                    <td className="whitespace-nowrap py-4 pl-3 pr-4 text-right text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => openManage(item)}
                        className="rounded-md bg-white px-3 py-1.5 font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50"
                      >
                        Administrar
                      </button>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>

        {filteredItems.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
            <div>
              Mostrando <span className="font-medium text-gray-900">{showingFrom}</span>–
              <span className="font-medium text-gray-900">{showingTo}</span> de{' '}
              <span className="font-medium text-gray-900">{filteredItems.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="rounded-md bg-white px-2.5 py-1.5 font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anterior
              </button>
              <span className="px-1 text-gray-700">
                Página <span className="font-medium text-gray-900">{safePage}</span> de{' '}
                <span className="font-medium text-gray-900">{totalPages}</span>
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="rounded-md bg-white px-2.5 py-1.5 font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-gray-200 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Administrar usuario {isSelf && '(yo)'}
                </h2>
                <p className="text-xs text-gray-500">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="text-sm text-gray-500 hover:text-gray-900"
              >
                Cerrar
              </button>
            </div>

            {error && (
              <div className="rounded-md bg-red-50 p-3 text-xs text-red-700">{error}</div>
            )}

            {/* Role Change with Confirmation */}
            <div className="rounded-lg border border-gray-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">Rol de usuario</p>
                  <p className="text-xs text-gray-500">
                    Actual: <strong>{selectedUser.role}</strong>
                  </p>
                </div>
                {!confirmRole && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmRole(true)}
                    className="rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50"
                  >
                    Cambiar a {selectedUser.role === 'admin' ? 'user' : 'admin'}
                  </button>
                )}
              </div>
              {confirmRole && (
                <div className="rounded-md bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                  <p>
                    ¿Confirmás cambiar el rol de <strong>{selectedUser.email}</strong> a{' '}
                    <strong>{selectedUser.role === 'admin' ? 'user' : 'admin'}</strong>?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const nextRole = selectedUser.role === 'admin' ? 'user' : 'admin';
                        void runAction(async () => {
                          await changeUserRoleAction(selectedUser.id, nextRole);
                          setSelectedUser({ ...selectedUser, role: nextRole });
                        });
                      }}
                      className="rounded bg-amber-700 px-3 py-1 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                    >
                      Confirmar cambio
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRole(false)}
                      className="rounded border border-amber-300 bg-white px-3 py-1 font-medium text-amber-900"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Email Verification & Security Tools */}
            <div className="rounded-lg border border-gray-200 p-4 space-y-3">
              <p className="text-sm font-medium text-gray-900">Correo y seguridad</p>
              <div className="flex flex-wrap gap-2">
                {selectedUser.emailVerified ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await unverifyUserAction(selectedUser.id);
                        setSelectedUser({ ...selectedUser, emailVerified: false });
                      })
                    }
                    className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                  >
                    Desverificar correo
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await verifyUserAction(selectedUser.id);
                        setSelectedUser({ ...selectedUser, emailVerified: true });
                      })
                    }
                    className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    Verificar correo
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy || selectedUser.activeSessions === 0}
                  onClick={() =>
                    void runAction(async () => {
                      await revokeUserSessionsAction(selectedUser.id);
                      setSelectedUser({ ...selectedUser, activeSessions: 0 });
                    })
                  }
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-40"
                >
                  Revocar sesiones ({selectedUser.activeSessions})
                </button>

                {selectedUser.totpEnabled && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        await disableUser2FAAction(selectedUser.id);
                        setSelectedUser({ ...selectedUser, totpEnabled: false });
                      })
                    }
                    className="rounded-md border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                  >
                    Desactivar 2FA
                  </button>
                )}
              </div>
            </div>

            {/* Danger Zone */}
            <div className="rounded-lg border border-red-200 bg-red-50/40 p-4 space-y-3">
              <p className="text-sm font-semibold text-red-900">Zona de peligro</p>
              {isSelf ? (
                <p className="text-xs text-red-700">
                  No podés deshabilitar ni eliminar tu propia cuenta mientras tenés la sesión activa.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-700">
                      {selectedUser.isDisabled ? 'Cuenta deshabilitada' : 'Cuenta habilitada'}
                    </span>
                    {!confirmDisable ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDisable(true)}
                        className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        {selectedUser.isDisabled ? 'Habilitar cuenta' : 'Deshabilitar cuenta'}
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const nextDisabled = !selectedUser.isDisabled;
                            void runAction(async () => {
                              await setUserDisabledAction(selectedUser.id, nextDisabled);
                              setSelectedUser({
                                ...selectedUser,
                                isDisabled: nextDisabled,
                                activeSessions: nextDisabled ? 0 : selectedUser.activeSessions,
                              });
                            });
                          }}
                          className="rounded bg-red-700 px-3 py-1 text-xs font-semibold text-white hover:bg-red-800"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDisable(false)}
                          className="rounded border border-gray-300 bg-white px-2.5 py-1 text-xs"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-red-200 pt-3 space-y-2">
                    <label className="block text-xs text-red-900">
                      Para eliminar permanentemente, escribí <strong>{selectedUser.email}</strong>:
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder={selectedUser.email}
                        value={confirmDeleteEmail}
                        onChange={e => setConfirmDeleteEmail(e.target.value)}
                        className="block w-full rounded-md border-red-300 text-xs"
                      />
                      <button
                        type="button"
                        disabled={
                          busy ||
                          confirmDeleteEmail.trim().toLowerCase() !==
                            selectedUser.email.toLowerCase()
                        }
                        onClick={() =>
                          void runAction(() => deleteUserAction(selectedUser.id), true)
                        }
                        className="shrink-0 rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-40"
                      >
                        Eliminar cuenta
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
