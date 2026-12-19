'use client';

import React, { useState, useTransition } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchDashboardStats } from '../actions';
import type { AuthStatsResponse, StatsRange } from '@/lib/auth-stats';

const RANGE_OPTIONS: Array<{ value: StatsRange; label: string }> = [
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: '90d', label: '90 días' },
  { value: '12m', label: '12 meses' },
];

function formatDayTick(day: string): string {
  const [, m, d] = day.split('-');
  return `${d}/${m}`;
}

function formatMonthTick(month: string): string {
  const [y, m] = month.split('-');
  const names = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const idx = Number(m) - 1;
  return `${names[idx] ?? m} ${y.slice(2)}`;
}

function pct(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

export default function DashboardAnalytics({
  initialStats,
}: {
  initialStats: AuthStatsResponse;
}) {
  const [stats, setStats] = useState<AuthStatsResponse>(initialStats);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRangeChange(nextRange: StatsRange) {
    if (nextRange === stats.range) return;
    setError(null);
    startTransition(async () => {
      try {
        const next = await fetchDashboardStats(nextRange);
        setStats(next);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudieron actualizar las estadísticas'
        );
      }
    });
  }

  const { summary, daily, monthly, byApp, authMethods } = stats;
  const stickiness = pct(summary.dauToday, summary.mau30d);

  const methodRows = [
    {
      label: 'Google OAuth',
      count: authMethods.google,
      color: 'bg-indigo-600',
    },
    {
      label: 'Email y contraseña',
      count: authMethods.password,
      color: 'bg-emerald-600',
    },
    {
      label: 'Passkeys (WebAuthn)',
      count: authMethods.passkey,
      color: 'bg-sky-600',
    },
    {
      label: '2FA (TOTP) activo',
      count: authMethods.totpEnabled,
      color: 'bg-amber-500',
    },
    {
      label: 'Email verificado',
      count: authMethods.verified,
      color: 'bg-gray-800',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + range selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Resumen SSO
          </h1>
          <p className="text-sm text-gray-500">
            Actividad de usuarios, logins, grants y uso por aplicación en Gati Auth.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
          {RANGE_OPTIONS.map((opt) => {
            const active = stats.range === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={isPending}
                onClick={() => handleRangeChange(opt.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-gray-900 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                } disabled:opacity-50`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Usuarios totales
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-gray-900">
            {summary.totalUsers}
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            +{summary.newUsers30d} en los últimos 30d
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            DAU / MAU
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-gray-900">
            {summary.dauToday}{' '}
            <span className="text-lg font-medium text-gray-400">
              / {summary.mau30d}
            </span>
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Retención DAU/MAU: <strong className="text-gray-800">{stickiness}%</strong>
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Sesiones activas
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-gray-900">
            {summary.activeSessionsNow}
          </p>
          <p className="mt-1 text-xs text-gray-500">Tokens vigentes hoy</p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Apps activas
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-gray-900">
            {summary.activeAppsCount}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Registradas en Gati Auth
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Logins / Grants
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-gray-900">
            {summary.eventsInRange}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            En los últimos {stats.range === '12m' ? '12 meses' : stats.range}
          </p>
        </div>
      </div>

      {/* Main charts row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Daily active users + logins */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-gray-900">
              Actividad diaria
            </h2>
            <p className="text-xs text-gray-500">
              Usuarios únicos activos (DAU) y logins/grants por día
            </p>
          </div>
          <div className={`h-72 w-full ${isPending ? 'opacity-60' : ''}`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradLogins" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradDau" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="day"
                  tickFormatter={formatDayTick}
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                  minTickGap={20}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                />
                <Tooltip
                  labelFormatter={(label) => `Día ${label}`}
                  contentStyle={{
                    borderRadius: '0.5rem',
                    border: '1px solid #e5e7eb',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="logins"
                  name="Logins / Grants"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  fill="url(#gradLogins)"
                />
                <Area
                  type="monotone"
                  dataKey="activeUsers"
                  name="Usuarios activos (DAU)"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#gradDau)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly active users + new users */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-gray-900">
              Actividad mensual (últimos 12 meses)
            </h2>
            <p className="text-xs text-gray-500">
              Usuarios activos mensuales (MAU) y nuevos registros
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="month"
                  tickFormatter={formatMonthTick}
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#6b7280', fontSize: 11 }}
                />
                <Tooltip
                  labelFormatter={(label) => `Mes ${label}`}
                  contentStyle={{
                    borderRadius: '0.5rem',
                    border: '1px solid #e5e7eb',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="activeUsers"
                  name="Activos (MAU)"
                  fill="#111827"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="newUsers"
                  name="Nuevos registros"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom row: by app + auth methods */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Per-app usage */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-gray-900">
              Uso por aplicación
            </h2>
            <p className="text-xs text-gray-500">
              Grants/logins, sesiones activas y usuarios únicos por app
            </p>
          </div>

          {byApp.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              Todavía no hay actividad registrada por aplicación.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={byApp.slice(0, 8)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: '#6b7280', fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="title"
                      width={130}
                      tick={{ fill: '#374151', fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '0.5rem',
                        border: '1px solid #e5e7eb',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="grants"
                      name="Logins / Grants"
                      fill="#4f46e5"
                      radius={[0, 4, 4, 0]}
                    />
                    <Bar
                      dataKey="activeSessions"
                      name="Sesiones activas"
                      fill="#059669"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                      <th className="py-2 pr-4">Aplicación</th>
                      <th className="px-3 py-2 text-right">Usuarios únicos</th>
                      <th className="px-3 py-2 text-right">Sesiones activas</th>
                      <th className="px-3 py-2 text-right">Grants</th>
                      <th className="py-2 pl-3 text-right">Refreshes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {byApp.map((app) => (
                      <tr key={app.appId} className="hover:bg-gray-50">
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-gray-900">
                            {app.title}
                          </div>
                          <div className="text-xs text-gray-400">
                            {app.appId}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                          {app.uniqueUsers}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                          {app.activeSessions}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
                          {app.grants}
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums text-gray-700">
                          {app.refreshes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Auth methods & security */}
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-gray-900">
              Métodos de auth y seguridad
            </h2>
            <p className="text-xs text-gray-500">
              Adopción sobre {authMethods.totalUsers} cuentas totales
            </p>
          </div>
          <div className="space-y-4">
            {methodRows.map((row) => {
              const percent = pct(row.count, authMethods.totalUsers);
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-gray-700">{row.label}</span>
                    <span className="tabular-nums text-xs text-gray-500">
                      <strong className="text-gray-900">{row.count}</strong> (
                      {percent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${row.color}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {summary.disabledUsers > 0 && (
            <p className="mt-5 rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-600">
              Cuentas deshabilitadas:{' '}
              <strong className="tabular-nums text-gray-900">
                {summary.disabledUsers}
              </strong>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
