'use client';

import React, { useState, useTransition } from 'react';
import type { QmpConfigValues } from '@/lib/qmp-edge-config';
import { updateQmpConfigAction } from '../actions';

export default function QmpEdgeConfigManager({
  initialConfig,
  canWrite,
  edgeConfigId,
}: {
  initialConfig: QmpConfigValues;
  canWrite: boolean;
  edgeConfigId: string;
}) {
  const [config, setConfig] = useState<QmpConfigValues>(initialConfig);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await updateQmpConfigAction(config);
      if (!res.ok) {
        setStatus({ type: 'err', msg: res.error });
        return;
      }
      setConfig(res.config);
      setStatus({
        type: 'ok',
        msg: 'Configuración guardada en Vercel Edge Config.',
      });
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            ¿Qué me pongo? · Edge Config
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Store <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs">{edgeConfigId}</code>
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
            config.read_only_mode
              ? 'bg-amber-100 text-amber-800'
              : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {config.read_only_mode ? 'Modo solo lectura ACTIVO' : 'Escritura habilitada'}
        </span>
      </div>

      {!canWrite && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Falta configurar <code className="font-mono font-semibold">VERCEL_API_TOKEN</code>{' '}
          en las variables de entorno de <strong>dashboard</strong> para poder
          editar Edge Config desde acá (por ahora estás en modo solo lectura).
        </div>
      )}

      {status && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            status.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {status.msg}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <label
              htmlFor="read_only_mode"
              className="text-sm font-medium text-gray-900"
            >
              Modo solo lectura (<code>read_only_mode</code>)
            </label>
            <p className="mt-0.5 text-xs text-gray-500">
              Bloquea todas las escrituras en QMP: registros, viajes, perfiles,
              ubicación, feedback, API keys y push.
            </p>
          </div>
          <input
            id="read_only_mode"
            type="checkbox"
            checked={config.read_only_mode}
            disabled={!canWrite || isPending}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, read_only_mode: e.target.checked }))
            }
            className="mt-1 h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
          />
        </div>

        <div>
          <label
            htmlFor="maintenance_message"
            className="block text-sm font-medium text-gray-900"
          >
            Mensaje de mantenimiento (<code>maintenance_message</code>)
          </label>
          <p className="mt-0.5 text-xs text-gray-500">
            Texto que ven los usuarios cuando <code>read_only_mode</code> está activo.
          </p>
          <input
            id="maintenance_message"
            type="text"
            value={config.maintenance_message}
            disabled={!canWrite || isPending}
            onChange={(e) =>
              setConfig((prev) => ({
                ...prev,
                maintenance_message: e.target.value,
              }))
            }
            placeholder="Ej: Estamos haciendo mantenimiento, volvé en unos minutos."
            className="mt-2 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm disabled:bg-gray-50"
          />
        </div>

        <div>
          <label
            htmlFor="aviso_qmp"
            className="block text-sm font-medium text-gray-900"
          >
            Banner de aviso (<code>aviso_qmp</code>)
          </label>
          <p className="mt-0.5 text-xs text-gray-500">
            Se muestra como aviso flotante dentro de QMP. Dejalo vacío para ocultarlo.
          </p>
          <input
            id="aviso_qmp"
            type="text"
            value={config.aviso_qmp}
            disabled={!canWrite || isPending}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, aviso_qmp: e.target.value }))
            }
            placeholder="Ej: ¡Ya podés crear viajes y compartirlos!"
            className="mt-2 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm disabled:bg-gray-50"
          />
        </div>

        <div>
          <label
            htmlFor="rate_limit_minutes"
            className="block text-sm font-medium text-gray-900"
          >
            Límite entre registros (<code>rate_limit_minutes</code>)
          </label>
          <p className="mt-0.5 text-xs text-gray-500">
            Minutos mínimos entre dos registros de outfit del mismo usuario (1–1440).
          </p>
          <input
            id="rate_limit_minutes"
            type="number"
            min={1}
            max={1440}
            value={config.rate_limit_minutes}
            disabled={!canWrite || isPending}
            onChange={(e) =>
              setConfig((prev) => ({
                ...prev,
                rate_limit_minutes: Number(e.target.value),
              }))
            }
            className="mt-2 block w-36 rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm disabled:bg-gray-50"
          />
        </div>

        <div className="space-y-3 border-t border-gray-100 pt-5">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">
              Kill switches por feature
            </h3>
            <p className="mt-0.5 text-xs text-gray-500">
              Desactivá una funcionalidad puntual en caliente sin redeployar.
            </p>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-md border border-gray-100 p-3">
            <div>
              <span className="block text-sm font-medium text-gray-900">
                Viajes (<code>trips_enabled</code>)
              </span>
              <span className="block text-xs text-gray-500">
                Habilita /app/viajes, creación/edición y enlaces compartidos.
              </span>
            </div>
            <input
              type="checkbox"
              checked={config.trips_enabled}
              disabled={!canWrite || isPending}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, trips_enabled: e.target.checked }))
              }
              className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
            />
          </label>

          <label className="flex items-center justify-between gap-4 rounded-md border border-gray-100 p-3">
            <div>
              <span className="block text-sm font-medium text-gray-900">
                Notificaciones Push (<code>push_enabled</code>)
              </span>
              <span className="block text-xs text-gray-500">
                Habilita suscripciones Web Push y el cron matutino.
              </span>
            </div>
            <input
              type="checkbox"
              checked={config.push_enabled}
              disabled={!canWrite || isPending}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, push_enabled: e.target.checked }))
              }
              className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
            />
          </label>

          <label className="flex items-center justify-between gap-4 rounded-md border border-gray-100 p-3">
            <div>
              <span className="block text-sm font-medium text-gray-900">
                API personal (<code>public_api_enabled</code>)
              </span>
              <span className="block text-xs text-gray-500">
                Habilita /api/v1/today para iOS Shortcuts y widgets.
              </span>
            </div>
            <input
              type="checkbox"
              checked={config.public_api_enabled}
              disabled={!canWrite || isPending}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  public_api_enabled: e.target.checked,
                }))
              }
              className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
            />
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={!canWrite || isPending}
            className="inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}
