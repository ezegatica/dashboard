'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { ApiKeyRecord } from '@/lib/auth-apikeys';
import { createApiKeyAction, revokeApiKeyAction } from '../actions';

function formatDate(ts: number | null) {
  if (!ts) return '—';
  return new Date(ts * 1000).toLocaleString('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export default function ApiKeysManager({ initialKeys }: { initialKeys: ApiKeyRecord[] }) {
  const router = useRouter();
  const [keys, setKeys] = useState<ApiKeyRecord[]>(initialKeys);
  const [name, setName] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    setCreatedSecret(null);
    setCopied(false);

    try {
      const days = expiresInDays.trim() ? Number(expiresInDays) : null;
      const res = await createApiKeyAction({
        name: name.trim(),
        expiresInDays: days && days > 0 ? days : null,
      });
      setKeys(prev => [res.record, ...prev]);
      setCreatedSecret(res.apiKey);
      setName('');
      setExpiresInDays('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la API key');
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    if (!confirm('¿Revocar esta API key? Cualquier cliente MCP que la use dejará de funcionar.')) {
      return;
    }
    setError(null);
    try {
      await revokeApiKeyAction(id);
      setKeys(prev => prev.map(k => (k.id === id ? { ...k, revoked: true } : k)));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo revocar la API key');
    }
  }

  async function copySecret() {
    if (!createdSecret) return;
    await navigator.clipboard.writeText(createdSecret);
    setCopied(true);
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://admin.ezegatica.com';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">API Keys (MCP &amp; Agentes)</h1>
        <p className="mt-1 text-sm text-gray-500">
          Generá API keys de administrador de larga duración para conectar clientes MCP sin depender de tokens temporales de 15 minutos.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {createdSecret && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-emerald-900">
              API Key generada (copiala ahora, no se volverá a mostrar):
            </p>
            <button
              type="button"
              onClick={() => void copySecret()}
              className="rounded-md bg-emerald-800 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              {copied ? 'Copiada ✓' : 'Copiar key'}
            </button>
          </div>
          <code className="block break-all rounded bg-white px-3 py-2 font-mono text-xs text-gray-900 border border-emerald-200">
            {createdSecret}
          </code>
          <div className="text-xs text-emerald-900">
            <p className="font-semibold mb-1">Ejemplo para configuración MCP:</p>
            <pre className="overflow-x-auto rounded bg-gray-900 p-3 text-[11px] text-gray-100">
{`{
  "mcpServers": {
    "gati-dashboard": {
      "url": "${origin}/api/mcp",
      "headers": {
        "Authorization": "Bearer ${createdSecret}"
      }
    }
  }
}`}
            </pre>
          </div>
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="block text-xs font-medium text-gray-700">Nombre</label>
          <input
            type="text"
            required
            placeholder="ej. Antigravity Local / Claude Desktop"
            value={name}
            onChange={e => setName(e.target.value)}
            className="mt-1 block w-full rounded-md border-gray-300 text-sm"
          />
        </div>
        <div className="w-full sm:w-44">
          <label className="block text-xs font-medium text-gray-700">
            Expira en días (opcional)
          </label>
          <input
            type="number"
            min="1"
            placeholder="Sin vencimiento"
            value={expiresInDays}
            onChange={e => setExpiresInDays(e.target.value)}
            className="mt-1 block w-full rounded-md border-gray-300 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="rounded-md bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
        >
          {creating ? 'Generando...' : 'Generar API Key'}
        </button>
      </form>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="py-3 pl-4 pr-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                Nombre
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                Prefijo
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                Último uso
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                Expira
              </th>
              <th className="px-3 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                Estado
              </th>
              <th className="py-3 pl-3 pr-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white text-sm">
            {keys.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-4 text-center text-gray-500">
                  No hay API keys creadas aún.
                </td>
              </tr>
            ) : (
              keys.map(k => (
                <tr key={k.id}>
                  <td className="py-3 pl-4 pr-3 font-medium text-gray-900">{k.name}</td>
                  <td className="px-3 py-3 font-mono text-xs text-gray-600">{k.keyPrefix}</td>
                  <td className="px-3 py-3 text-xs text-gray-500">{formatDate(k.lastUsedAt)}</td>
                  <td className="px-3 py-3 text-xs text-gray-500">
                    {k.expiresAt ? formatDate(k.expiresAt) : 'Nunca'}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        k.revoked
                          ? 'bg-red-100 text-red-700'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {k.revoked ? 'Revocada' : 'Activa'}
                    </span>
                  </td>
                  <td className="py-3 pl-3 pr-4 text-right">
                    {!k.revoked && (
                      <button
                        type="button"
                        onClick={() => void handleRevoke(k.id)}
                        className="text-xs font-semibold text-red-600 hover:text-red-800"
                      >
                        Revocar
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
