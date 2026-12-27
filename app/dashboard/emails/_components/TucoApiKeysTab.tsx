'use client';

import React, { useMemo, useState, useTransition } from 'react';
import type {
  EmailTemplateInfo,
  MailerApiKeyRecord,
  MailerKeyEnvironment,
} from '@/lib/mailer';
import {
  createMailerApiKeyAction,
  listMailerApiKeysAction,
  revokeMailerApiKeyAction,
} from '../actions';

const KNOWN_SENDERS = [
  'no-reply-gastos',
  'no-reply-auth',
  'alerts-robot',
  'alerts-qmp',
  'alerts-spotify',
  'no-reply-gati',
];

const ENVIRONMENTS: MailerKeyEnvironment[] = ['production', 'preview', 'development'];
const SLUG_REGEX = /^[a-z0-9][a-z0-9-]*$/;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function generateSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function formatDate(ts: number | null): string {
  if (ts == null) return '—';
  return new Date(ts).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getKeyStatus(record: MailerApiKeyRecord): { label: string; className: string } {
  if (record.revokedAt != null) {
    return { label: 'Revocada', className: 'bg-red-100 text-red-700' };
  }
  if (record.expiresAt != null && record.expiresAt <= Date.now()) {
    return { label: 'Expirada', className: 'bg-amber-100 text-amber-800' };
  }
  return { label: 'Activa', className: 'bg-emerald-100 text-emerald-800' };
}

function toggleItem<T extends string>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export default function TucoApiKeysTab({
  initialKeys,
  templates,
  senders = {},
}: {
  initialKeys: MailerApiKeyRecord[];
  templates: EmailTemplateInfo[];
  senders?: Record<string, string>;
}) {
  const [keys, setKeys] = useState<MailerApiKeyRecord[]>(initialKeys);
  const [name, setName] = useState('');
  const [sourceApp, setSourceApp] = useState('');
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([]);
  const [selectedSenders, setSelectedSenders] = useState<string[]>([]);
  const [selectedEnvs, setSelectedEnvs] = useState<MailerKeyEnvironment[]>(['production']);
  const [expiresInDays, setExpiresInDays] = useState('');

  const [createdKey, setCreatedKey] = useState<{
    fullKey: string;
    templateId: string;
    senderId: string;
    environment: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [isPending, startTransition] = useTransition();

  const availableSenders = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const [id, addr] of Object.entries(senders)) {
      map.set(id, addr);
    }
    for (const t of templates) {
      if (t.defaultSender && !map.has(t.defaultSender)) {
        map.set(t.defaultSender, t.defaultSenderAddress || undefined);
      }
    }
    for (const id of KNOWN_SENDERS) {
      if (!map.has(id)) {
        map.set(id, undefined);
      }
    }
    return Array.from(map.entries()).map(([id, address]) => ({ id, address }));
  }, [senders, templates]);

  const handleRefresh = () => {
    setError(null);
    startTransition(async () => {
      const res = await listMailerApiKeysAction();
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setKeys(res.data);
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreatedKey(null);
    setCopied(false);

    const trimmedName = name.trim();
    const normalizedApp = sourceApp.trim().toLowerCase();

    if (!trimmedName) {
      setError('Ingresá un nombre para la API key.');
      return;
    }
    if (!SLUG_REGEX.test(normalizedApp)) {
      setError('App origen (sourceApp) debe ser un slug en minúsculas (a-z, 0-9 y guiones).');
      return;
    }
    if (selectedTemplates.length === 0) {
      setError('Seleccioná al menos un template permitido.');
      return;
    }
    if (selectedSenders.length === 0) {
      setError('Seleccioná al menos un remitente permitido.');
      return;
    }
    if (selectedEnvs.length === 0) {
      setError('Seleccioná al menos un ambiente permitido.');
      return;
    }

    const parsedDays = expiresInDays.trim() ? Number(expiresInDays) : null;
    if (parsedDays !== null && (!Number.isFinite(parsedDays) || parsedDays <= 0)) {
      setError('El vencimiento en días debe ser un número mayor a 0.');
      return;
    }

    setCreating(true);
    try {
      const id = generateId();
      const secret = generateSecret();
      const keyHash = await sha256Hex(secret);
      const keyPrefix = `tuco_mk_${id}...`;
      const fullKey = `tuco_mk_${id}.${secret}`;

      const res = await createMailerApiKeyAction({
        id,
        keyPrefix,
        keyHash,
        name: trimmedName,
        sourceApp: normalizedApp,
        allowedTemplates: selectedTemplates,
        allowedSenders: selectedSenders,
        allowedEnvironments: selectedEnvs,
        ...(parsedDays !== null ? { expiresInDays: Math.floor(parsedDays) } : {}),
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      setKeys((prev) => [res.data.record, ...prev]);
      setCreatedKey({
        fullKey,
        templateId: selectedTemplates[0],
        senderId: selectedSenders[0],
        environment: selectedEnvs[0],
      });
      setName('');
      setSourceApp('');
      setSelectedTemplates([]);
      setSelectedSenders([]);
      setSelectedEnvs(['production']);
      setExpiresInDays('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar la API key.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = (id: string) => {
    if (
      !confirm(
        '¿Revocar esta API key de Tuco? Cualquier app externa que la use dejará de poder enviar correos.'
      )
    ) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await revokeMailerApiKeyAction(id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setKeys((prev) =>
        prev.map((k) => (k.id === id ? { ...k, revokedAt: Date.now() } : k))
      );
    });
  };

  const handleCopy = async () => {
    if (!createdKey) return;
    await navigator.clipboard.writeText(createdKey.fullKey);
    setCopied(true);
  };

  const snippet = createdKey
    ? `curl -X POST https://tuco.eze.net.ar/api/send \\
  -H "Authorization: Bearer ${createdKey.fullKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "templateId": "${createdKey.templateId}",
    "senderId": "${createdKey.senderId}",
    "environment": "${createdKey.environment}",
    "to": "user@example.com",
    "params": {}
  }'`
    : '';

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {createdKey && (
        <div className="space-y-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-emerald-900">
              API Key generada (copiala ahora, no se volverá a mostrar):
            </p>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="rounded-md bg-emerald-800 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              {copied ? 'Copiada ✓' : 'Copiar key'}
            </button>
          </div>
          <code className="block break-all rounded border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-gray-900">
            {createdKey.fullKey}
          </code>
          <p className="text-xs text-emerald-900">
            <strong>Importante:</strong> los scopes son <strong>inmutables</strong>. Si necesitás agregar o quitar templates, remitentes o ambientes, creá una nueva key y revocá esta.
          </p>
          <div className="text-xs text-emerald-900">
            <p className="mb-1 font-semibold">Ejemplo de uso:</p>
            <pre className="overflow-x-auto rounded bg-gray-900 p-3 text-[11px] text-gray-100">
              {snippet}
            </pre>
          </div>
        </div>
      )}

      {/* Creation Form */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="space-y-5 rounded-lg border border-gray-200 bg-white p-5 shadow-sm"
      >
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            Crear API Key para Tuco
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            El secreto se genera y se hashea (SHA-256) directamente en tu navegador; el servidor nunca ve la key en texto plano. Los scopes son inmutables.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-gray-700">Nombre</label>
            <input
              type="text"
              required
              placeholder="gastos-vercel"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700">
              App origen (sourceApp)
            </label>
            <input
              type="text"
              required
              placeholder="gastos"
              value={sourceApp}
              onChange={(e) => setSourceApp(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-1.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700">
              Vencimiento (días, opcional)
            </label>
            <input
              type="number"
              min="1"
              placeholder="Sin vencimiento"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        {/* Templates */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-gray-700">
              Templates permitidos ({selectedTemplates.length} seleccionados)
            </span>
            <span className="text-[11px] text-gray-400">Scope inmutable</span>
          </div>
          {templates.length === 0 ? (
            <p className="rounded-md border border-dashed border-gray-300 px-3 py-2 text-xs text-gray-500">
              No hay templates cargados.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => (
                <label
                  key={t.id}
                  className="flex cursor-pointer items-start gap-2 rounded-md border border-gray-200 px-3 py-2 text-xs hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedTemplates.includes(t.id)}
                    onChange={() =>
                      setSelectedTemplates((prev) => toggleItem(prev, t.id))
                    }
                    className="mt-0.5"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-mono font-medium text-gray-900">
                      {t.id}
                    </span>
                    <span className="block truncate text-[11px] text-gray-500">
                      {t.name}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Senders */}
        <div>
          <div className="mb-2 text-xs font-medium text-gray-700">
            Remitentes permitidos ({selectedSenders.length} seleccionados)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {availableSenders.map((s) => (
              <label
                key={s.id}
                className="flex cursor-pointer items-start gap-2 rounded-md border border-gray-200 px-3 py-2 text-xs hover:bg-gray-50"
              >
                <input
                  type="checkbox"
                  checked={selectedSenders.includes(s.id)}
                  onChange={() =>
                    setSelectedSenders((prev) => toggleItem(prev, s.id))
                  }
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block truncate font-mono font-medium text-gray-900">
                    {s.id}
                  </span>
                  {s.address && (
                    <span className="block truncate text-[11px] text-gray-500">
                      {s.address}
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Environments */}
        <div>
          <div className="mb-2 text-xs font-medium text-gray-700">
            Ambientes permitidos
          </div>
          <div className="flex flex-wrap gap-3">
            {ENVIRONMENTS.map((env) => (
              <label
                key={env}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-gray-200 px-3 py-1.5 text-xs hover:bg-gray-50"
              >
                <input
                  type="checkbox"
                  checked={selectedEnvs.includes(env)}
                  onChange={() =>
                    setSelectedEnvs((prev) => toggleItem(prev, env))
                  }
                />
                <span className="font-mono text-gray-800">{env}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={creating}
            className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
          >
            {creating ? 'Generando...' : 'Generar API Key'}
          </button>
          <span className="text-[11px] text-gray-400">
            Solo se envía el hash SHA-256 al servidor.
          </span>
        </div>
      </form>

      {/* Keys Table */}
      <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">
            Keys existentes ({keys.length})
          </h2>
          <button
            type="button"
            disabled={isPending}
            onClick={handleRefresh}
            className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {isPending ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-3 py-2">Nombre / Prefijo</th>
                <th className="px-3 py-2">App origen</th>
                <th className="px-3 py-2">Scopes</th>
                <th className="px-3 py-2">Último uso</th>
                <th className="px-3 py-2">Vencimiento</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {keys.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-gray-400">
                    No hay API keys de Tuco creadas aún.
                  </td>
                </tr>
              ) : (
                keys.map((k) => {
                  const status = getKeyStatus(k);
                  return (
                    <tr key={k.id} className="align-top hover:bg-gray-50">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-gray-900">{k.name}</div>
                        <div className="font-mono text-[11px] text-gray-500">
                          {k.keyPrefix}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-gray-700">
                        {k.sourceApp}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="space-y-1 text-[10px]">
                          <div className="flex flex-wrap gap-1">
                            {k.allowedTemplates.map((tpl) => (
                              <span
                                key={`tpl-${tpl}`}
                                className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-blue-700"
                              >
                                {tpl}
                              </span>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {k.allowedSenders.map((snd) => (
                              <span
                                key={`snd-${snd}`}
                                className="rounded bg-purple-50 px-1.5 py-0.5 font-mono text-purple-700"
                              >
                                {snd}
                              </span>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {k.allowedEnvironments.map((env) => (
                              <span
                                key={`env-${env}`}
                                className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-gray-700"
                              >
                                {env}
                              </span>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-gray-500">
                        {formatDate(k.lastUsedAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-gray-500">
                        {k.expiresAt != null ? formatDate(k.expiresAt) : 'Nunca'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        {k.revokedAt == null && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRevoke(k.id)}
                            className="text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                          >
                            Revocar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
