'use client';

import React, { useCallback, useEffect, useState, useTransition } from 'react';
import type {
  EmailLogDetail,
  EmailLogStatus,
  EmailLogSummary,
  EmailMetrics7d,
  EmailModeOverride,
  EmailTemplateInfo,
  MailerApiKeyRecord,
} from '@/lib/mailer';
import {
  getEmailLogAction,
  listEmailLogsAction,
  listEmailTemplatesAction,
  retryEmailLogAction,
  sendTestEmailAction,
  setEmailTemplateOverrideAction,
} from '../actions';
import TucoApiKeysTab from './TucoApiKeysTab';

const STATUS_STYLES: Record<EmailLogStatus, string> = {
  sent: 'bg-green-100 text-green-800',
  redirected: 'bg-blue-100 text-blue-800',
  intercepted: 'bg-amber-100 text-amber-800',
  failed: 'bg-red-100 text-red-800',
};

const DELIVERY_STYLES: Record<string, string> = {
  delivered: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  sent: 'bg-gray-50 text-gray-600 border border-gray-200',
  delayed: 'bg-amber-50 text-amber-700 border border-amber-200',
  bounced: 'bg-red-50 text-red-700 border border-red-200',
  complained: 'bg-red-50 text-red-700 border border-red-200',
};

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function EmailsManager({
  initialItems,
  initialTotal,
  initialMetrics,
  initialTemplates,
  initialSenders = {},
  initialKeys = [],
  defaultAdminEmail,
}: {
  initialItems: EmailLogSummary[];
  initialTotal: number;
  initialMetrics: EmailMetrics7d;
  initialTemplates: EmailTemplateInfo[];
  initialSenders?: Record<string, string>;
  initialKeys?: MailerApiKeyRecord[];
  defaultAdminEmail: string;
}) {
  const [tab, setTab] = useState<'logs' | 'templates' | 'keys'>('logs');
  const [items, setItems] = useState<EmailLogSummary[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [metrics, setMetrics] = useState<EmailMetrics7d>(initialMetrics);
  const [templates, setTemplates] = useState<EmailTemplateInfo[]>(initialTemplates);
  const [senders, setSenders] = useState<Record<string, string>>(initialSenders);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [appFilter, setAppFilter] = useState('all');
  const [templateFilter, setTemplateFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [offset, setOffset] = useState(0);
  const limit = 25;

  // Detail modal
  const [selectedDetail, setSelectedDetail] = useState<EmailLogDetail | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [viewRaw, setViewRaw] = useState(false);
  const [modalFeedback, setModalFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Test email form
  const [testTemplateId, setTestTemplateId] = useState(initialTemplates[0]?.id ?? '');
  const [testVariant, setTestVariant] = useState(initialTemplates[0]?.variants[0]?.key ?? '');
  const [testTo, setTestTo] = useState(defaultAdminEmail);
  const [testMode, setTestMode] = useState<'sink' | 'send'>('sink');
  const [testFeedback, setTestFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [listError, setListError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadLogs = useCallback(
    (nextOffset = 0, overrides?: { onlyIssues?: boolean; status?: string }) => {
      const effectiveOnlyIssues = overrides?.onlyIssues ?? onlyIssues;
      const effectiveStatus = overrides?.status ?? statusFilter;
      setListError(null);
      startTransition(async () => {
        const res = await listEmailLogsAction({
          limit,
          offset: nextOffset,
          status: effectiveStatus === 'all' ? undefined : effectiveStatus,
          sourceApp: appFilter === 'all' ? undefined : appFilter,
          templateId: templateFilter === 'all' ? undefined : templateFilter,
          search: search.trim() || undefined,
          onlyIssues: effectiveOnlyIssues,
        });
        if (!res.ok) {
          setListError(res.error);
          return;
        }
        setItems(res.data.items);
        setTotal(res.data.total);
        setMetrics(res.data.metrics);
        setOffset(nextOffset);
      });
    },
    [appFilter, onlyIssues, search, statusFilter, templateFilter]
  );

  const refreshTemplates = useCallback(async () => {
    const res = await listEmailTemplatesAction();
    if (res.ok) {
      setTemplates(res.data.templates);
      setSenders(res.data.senders);
    }
  }, []);

  useEffect(() => {
    const def = templates.find((t) => t.id === testTemplateId);
    if (def && !def.variants.some((v) => v.key === testVariant)) {
      setTestVariant(def.variants[0]?.key ?? '');
    }
  }, [testTemplateId, testVariant, templates]);

  const openModal = async (id: string) => {
    setModalLoading(true);
    setModalFeedback(null);
    setViewRaw(false);
    setSelectedDetail(null);
    const res = await getEmailLogAction(id);
    setModalLoading(false);
    if (!res.ok) {
      setListError(res.error);
      return;
    }
    setSelectedDetail(res.data);
  };

  const handleRetry = (id: string, forceSend: boolean) => {
    setModalFeedback(null);
    startTransition(async () => {
      const res = await retryEmailLogAction(id, forceSend);
      if (!res.ok) {
        setModalFeedback({ type: 'err', msg: res.error });
        return;
      }
      if (!res.data.ok) {
        setModalFeedback({ type: 'err', msg: res.data.error || 'Falló el reenvío' });
        return;
      }
      setModalFeedback({
        type: 'ok',
        msg: `Reenviado (${res.data.status}) — logId: ${res.data.logId}`,
      });
      loadLogs(offset);
    });
  };

  const handleOverrideChange = (templateId: string, modeOverride: EmailModeOverride) => {
    startTransition(async () => {
      const res = await setEmailTemplateOverrideAction(templateId, modeOverride);
      if (!res.ok) {
        setListError(res.error);
        return;
      }
      await refreshTemplates();
    });
  };

  const handleSendTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testTemplateId || !testTo.trim()) return;
    setTestFeedback(null);
    startTransition(async () => {
      const res = await sendTestEmailAction({
        templateId: testTemplateId,
        variant: testVariant || undefined,
        to: testTo.trim(),
        mode: testMode,
      });
      if (!res.ok) {
        setTestFeedback({ type: 'err', msg: res.error });
        return;
      }
      if (!res.data.ok) {
        setTestFeedback({ type: 'err', msg: res.data.error || 'No se pudo enviar' });
        return;
      }
      setTestFeedback({
        type: 'ok',
        msg: `Prueba registrada (${res.data.status}) — ID: ${res.data.logId}`,
      });
      loadLogs(0);
    });
  };

  const activeTestTemplate = templates.find((t) => t.id === testTemplateId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Emails (Mailer)</h1>
          <p className="text-sm text-gray-500">
            Auditoría centralizada vía <code className="rounded bg-gray-100 px-1">auth-2 → mailer</code> (privado, sin URL pública).
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'logs'
                ? 'bg-gray-900 text-white'
                : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            Historial ({total})
          </button>
          <button
            type="button"
            onClick={() => setTab('templates')}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'templates'
                ? 'bg-gray-900 text-white'
                : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            Templates &amp; Pruebas
          </button>
          <button
            type="button"
            onClick={() => setTab('keys')}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === 'keys'
                ? 'bg-gray-900 text-white'
                : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            API Keys (Tuco)
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase text-gray-500">Enviados (7d)</div>
          <div className="mt-1 text-2xl font-bold text-gray-900">{metrics.sent7d}</div>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase text-gray-500">Tasa de entrega</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {metrics.deliveryRate != null ? `${metrics.deliveryRate}%` : '—'}
          </div>
          <div className="text-[11px] text-gray-400">{metrics.delivered7d} entregados</div>
        </div>
        <button
          type="button"
          onClick={() => {
            setTab('logs');
            setOnlyIssues(false);
            setStatusFilter('failed');
            loadLogs(0, { onlyIssues: false, status: 'failed' });
          }}
          className="rounded-lg border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:border-red-300"
        >
          <div className="text-xs font-medium uppercase text-gray-500">Fallidos (7d)</div>
          <div className="mt-1 text-2xl font-bold text-red-600">{metrics.failed7d}</div>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('logs');
            setOnlyIssues(false);
            setStatusFilter('intercepted');
            loadLogs(0, { onlyIssues: false, status: 'intercepted' });
          }}
          className="rounded-lg border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-300"
        >
          <div className="text-xs font-medium uppercase text-gray-500">Interceptados (7d)</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">{metrics.intercepted7d}</div>
        </button>
      </div>

      {listError && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {listError}
        </div>
      )}

      {tab === 'logs' ? (
        <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
          {/* Filters */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadLogs(0);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar destinatario, asunto o template..."
              className="min-w-[220px] flex-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm"
            >
              <option value="all">Todos los estados</option>
              <option value="sent">sent</option>
              <option value="redirected">redirected</option>
              <option value="intercepted">intercepted</option>
              <option value="failed">failed</option>
            </select>
            <select
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value)}
              className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm"
            >
              <option value="all">Todas las apps</option>
              <option value="auth-2">auth-2</option>
              <option value="healthy">healthy</option>
              <option value="spotify">spotify</option>
              <option value="dashboard-test">dashboard-test</option>
            </select>
            <select
              value={templateFilter}
              onChange={(e) => setTemplateFilter(e.target.value)}
              className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm"
            >
              <option value="all">Todos los templates</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1.5 text-xs text-gray-600">
              <input
                type="checkbox"
                checked={onlyIssues}
                onChange={(e) => setOnlyIssues(e.target.checked)}
              />
              Solo problemas
            </label>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
            >
              {isPending ? 'Cargando...' : 'Filtrar'}
            </button>
          </form>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">App / Env</th>
                  <th className="px-3 py-2">Template</th>
                  <th className="px-3 py-2">Destino</th>
                  <th className="px-3 py-2">Asunto</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-gray-400">
                      Sin correos registrados para estos filtros.
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr key={row.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs text-gray-600">
                        {formatDate(row.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                        <div className="font-medium text-gray-900">{row.sourceApp}</div>
                        <div className="text-gray-400">{row.environment}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-gray-700">
                        <span>{row.templateId}</span>{' '}
                        <span className="rounded bg-gray-100 px-1 py-0.5 text-[10px] text-gray-500">
                          v{row.templateVersion}
                        </span>
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2.5 text-xs text-gray-700" title={row.originalTo}>
                        {row.originalTo}
                      </td>
                      <td className="max-w-[240px] truncate px-3 py-2.5 text-xs text-gray-800" title={row.subject}>
                        {row.subject}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[row.status]}`}
                          >
                            {row.status}
                          </span>
                          {row.deliveryStatus && (
                            <span
                              className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[10px] ${
                                DELIVERY_STYLES[row.deliveryStatus] ?? 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {row.deliveryStatus}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openModal(row.id)}
                          className="rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                        >
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2 text-xs text-gray-500">
            <span>
              Mostrando {items.length} de {total}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset <= 0 || isPending}
                onClick={() => loadLogs(Math.max(0, offset - limit))}
                className="rounded border border-gray-300 px-2.5 py-1 disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={offset + limit >= total || isPending}
                onClick={() => loadLogs(offset + limit)}
                className="rounded border border-gray-300 px-2.5 py-1 disabled:opacity-40"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      ) : tab === 'keys' ? (
        <TucoApiKeysTab
          initialKeys={initialKeys}
          templates={templates}
          senders={senders}
        />
      ) : (
        <div className="space-y-6">
          {/* Template overrides */}
          <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-gray-900">
              Overrides en vivo por template
            </h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Cambiá el comportamiento de un template al instante sin redeployar <code className="rounded bg-gray-100 px-1">mailer</code>.
            </p>
            <div className="mt-4 divide-y divide-gray-100">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-gray-900">{t.name}</span>
                      <code className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-600">
                        {t.id}
                      </code>
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                        v{t.latestVersion}
                      </span>
                      {t.sensitive && (
                        <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-medium text-purple-800">
                          sensible
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500">
                      {t.description} · From: <span className="font-mono">{t.defaultSender}</span> · Preview default: <b>{t.defaultPreviewMode}</b>
                    </p>
                  </div>
                  <select
                    aria-label={`Override para ${t.id}`}
                    value={t.modeOverride}
                    disabled={isPending}
                    onChange={(e) =>
                      handleOverrideChange(t.id, e.target.value as EmailModeOverride)
                    }
                    className="rounded-md border border-gray-300 px-2.5 py-1.5 text-sm"
                  >
                    <option value="default">default</option>
                    <option value="sink">sink (solo D1)</option>
                    <option value="redirect">redirect (a casilla test)</option>
                    <option value="disabled">disabled (kill switch)</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Send test email */}
          <form
            onSubmit={handleSendTest}
            className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 shadow-sm"
          >
            <div>
              <h2 className="text-base font-semibold text-gray-900">Enviar prueba</h2>
              <p className="text-xs text-gray-500">
                Renderiza un template con datos de ejemplo para probarlo en el visor o en tu Gmail real.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <select
                value={testTemplateId}
                onChange={(e) => setTestTemplateId(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id}
                  </option>
                ))}
              </select>
              <select
                value={testVariant}
                onChange={(e) => setTestVariant(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                {(activeTestTemplate?.variants ?? []).map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.label}
                  </option>
                ))}
              </select>
              <input
                type="email"
                required
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
                placeholder="destino@ezegatica.com"
                className="rounded-md border border-gray-300 px-3 py-2 text-sm"
              />
              <select
                value={testMode}
                onChange={(e) => setTestMode(e.target.value as 'sink' | 'send')}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="sink">Solo guardar en DB (sink)</option>
                <option value="send">Enviar real vía Resend</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={isPending}
                className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
              >
                {isPending ? 'Procesando...' : 'Ejecutar prueba'}
              </button>
              {testFeedback && (
                <span
                  className={`text-sm ${
                    testFeedback.type === 'ok' ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {testFeedback.msg}
                </span>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Detail Modal */}
      {(modalLoading || selectedDetail) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            if (!modalLoading) setSelectedDetail(null);
          }}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {selectedDetail?.subject ?? 'Cargando correo...'}
                </h3>
                {selectedDetail && (
                  <p className="mt-0.5 text-xs text-gray-500">
                    {selectedDetail.fromAddress} → {selectedDetail.originalTo}
                    {selectedDetail.actualTo !== selectedDetail.originalTo
                      ? ` (entregado a: ${selectedDetail.actualTo})`
                      : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded px-2 py-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            {modalLoading || !selectedDetail ? (
              <div className="p-10 text-center text-sm text-gray-500">Cargando...</div>
            ) : (
              <div className="flex flex-1 flex-col overflow-y-auto p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3 text-xs md:grid-cols-4">
                  <div>
                    <span className="text-gray-400">Estado:</span>{' '}
                    <span className="font-semibold">{selectedDetail.status}</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Delivery (webhook):</span>{' '}
                    <span className="font-semibold">
                      {selectedDetail.deliveryStatus ?? '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Resend live:</span>{' '}
                    <span className="font-semibold">
                      {selectedDetail.resendLiveStatus?.lastEvent ??
                        selectedDetail.resendLiveStatus?.error ??
                        '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400">Template:</span>{' '}
                    <span className="font-mono">
                      {selectedDetail.templateId} v{selectedDetail.templateVersion}
                    </span>
                  </div>
                </div>

                {selectedDetail.errorMessage && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {selectedDetail.errorMessage}
                  </div>
                )}

                {modalFeedback && (
                  <div
                    className={`rounded-md border px-3 py-2 text-xs ${
                      modalFeedback.type === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-red-200 bg-red-50 text-red-700'
                    }`}
                  >
                    {modalFeedback.msg}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setViewRaw(false)}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        !viewRaw ? 'bg-gray-900 text-white' : 'border border-gray-300 text-gray-700'
                      }`}
                    >
                      Vista previa
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewRaw(true)}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        viewRaw ? 'bg-gray-900 text-white' : 'border border-gray-300 text-gray-700'
                      }`}
                    >
                      HTML / Params
                    </button>
                  </div>

                  {selectedDetail.allowRetry && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRetry(selectedDetail.id, false)}
                        className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-100 disabled:opacity-50"
                      >
                        Reintentar (según reglas)
                      </button>
                      {selectedDetail.status === 'intercepted' && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleRetry(selectedDetail.id, true)}
                          className="rounded bg-gray-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                          Forzar envío real
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {selectedDetail.htmlBody ? (
                  viewRaw ? (
                    <div className="space-y-3">
                      <pre className="max-h-48 overflow-auto rounded-lg bg-gray-900 p-3 text-xs text-gray-100">
                        {selectedDetail.paramsJson}
                      </pre>
                      <pre className="max-h-80 overflow-auto rounded-lg bg-gray-900 p-3 text-xs text-gray-100">
                        {selectedDetail.htmlBody}
                      </pre>
                    </div>
                  ) : (
                    <iframe
                      title="Email preview"
                      sandbox=""
                      srcDoc={selectedDetail.htmlBody}
                      className="h-[460px] w-full rounded-lg border border-gray-200 bg-white"
                    />
                  )
                ) : (
                  <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500">
                    El cuerpo HTML fue purgado por retención o no está disponible.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
