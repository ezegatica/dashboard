'use client';

import React, { useCallback, useEffect, useState, useTransition } from 'react';
import type { QmpPushSubscriber, QmpPushTarget } from '@/lib/qmp-push';
import {
  getQmpPushSubscribersAction,
  sendQmpUserPushAction,
} from '../actions';

export default function QmpPushTrigger() {
  const [target, setTarget] = useState<QmpPushTarget>('prod');
  const [subscribers, setSubscribers] = useState<QmpPushSubscriber[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const loadSubscribers = useCallback(async (envTarget: QmpPushTarget) => {
    setLoadingList(true);
    setListError(null);
    const res = await getQmpPushSubscribersAction(envTarget);
    setLoadingList(false);
    if (!res.ok) {
      setSubscribers([]);
      setSelectedUserId('');
      setListError(res.error);
      return;
    }
    setSubscribers(res.subscribers);
    setSelectedUserId((prev) =>
      res.subscribers.some((s) => s.userId === prev)
        ? prev
        : res.subscribers[0]?.userId ?? ''
    );
  }, []);

  useEffect(() => {
    void loadSubscribers(target);
  }, [target, loadSubscribers]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    setStatus(null);
    startTransition(async () => {
      const res = await sendQmpUserPushAction({
        userId: selectedUserId,
        title,
        body,
        target,
      });
      if (!res.ok) {
        setStatus({ type: 'err', msg: res.error });
        return;
      }
      setStatus({
        type: 'ok',
        msg: `Enviada a ${res.result.sent} dispositivo(s) (${res.result.notification.title} — ${res.result.notification.body})${
          res.result.removed > 0
            ? `. Se limpiaron ${res.result.removed} suscripción(es) vencida(s).`
            : '.'
        }`,
      });
    });
  };

  return (
    <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-gray-900">
            Enviar notificación push manual
          </h3>
          <p className="mt-0.5 text-xs text-gray-500">
            Dispara una push individual vía{' '}
            <code className="rounded bg-gray-100 px-1 py-0.5 text-[11px]">
              skyler.eze.net.ar
            </code>{' '}
            (solo admins, validado con Gati Auth SSO).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Ambiente"
            value={target}
            onChange={(e) => {
              setStatus(null);
              setTarget(e.target.value as QmpPushTarget);
            }}
            className="rounded-md border-gray-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
          >
            <option value="prod">Producción</option>
            <option value="preview">Preview</option>
          </select>
          <button
            type="button"
            disabled={loadingList}
            onClick={() => void loadSubscribers(target)}
            className="inline-flex items-center rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
          >
            {loadingList ? 'Cargando...' : 'Actualizar'}
          </button>
        </div>
      </div>

      {listError && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {listError}
        </div>
      )}

      {status && (
        <div
          className={`rounded-md border p-3 text-sm ${
            status.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {status.msg}
        </div>
      )}

      <form onSubmit={handleSend} className="space-y-4">
        <div>
          <label
            htmlFor="qmp-push-user"
            className="block text-sm font-medium text-gray-900"
          >
            Usuario suscripto
          </label>
          <select
            id="qmp-push-user"
            value={selectedUserId}
            disabled={loadingList || subscribers.length === 0 || isPending}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="mt-1.5 block w-full rounded-md border-gray-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 disabled:bg-gray-50"
          >
            {subscribers.length === 0 ? (
              <option value="">
                {loadingList
                  ? 'Cargando usuarios...'
                  : 'No hay usuarios con push habilitadas'}
              </option>
            ) : (
              subscribers.map((s) => (
                <option key={s.userId} value={s.userId}>
                  {(s.email || s.userId)} — {s.cityName} —{' '}
                  {String(s.hour).padStart(2, '0')}:00 — {s.subscriptionsCount}{' '}
                  disp.
                </option>
              ))
            )}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="qmp-push-title"
              className="block text-sm font-medium text-gray-900"
            >
              Título (opcional)
            </label>
            <input
              id="qmp-push-title"
              type="text"
              value={title}
              disabled={isPending}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Aviso de prueba"
              className="mt-1.5 block w-full rounded-md border-gray-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 disabled:bg-gray-50"
            />
          </div>
          <div>
            <label
              htmlFor="qmp-push-body"
              className="block text-sm font-medium text-gray-900"
            >
              Mensaje (opcional)
            </label>
            <input
              id="qmp-push-body"
              type="text"
              value={body}
              disabled={isPending}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Ej: Todo funcionando ok"
              className="mt-1.5 block w-full rounded-md border-gray-300 text-sm shadow-sm focus:border-indigo-500 focus:ring-indigo-500 disabled:bg-gray-50"
            />
          </div>
        </div>
        <p className="text-xs text-gray-500">
          Si los dejás vacíos, se envía la recomendación real del día del usuario.
        </p>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!selectedUserId || loadingList || isPending}
            className="inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? 'Enviando...' : 'Enviar notificación'}
          </button>
        </div>
      </form>
    </div>
  );
}
