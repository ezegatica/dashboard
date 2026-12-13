'use client';

import React, { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { GatiApp, GatiWhitelistEntry, UpsertAppInput } from '@gati/auth';
import {
  addWhitelistAction,
  deleteAppAction,
  listAllGroupsAction,
  listAppGroupsAction,
  listWhitelistAction,
  removeWhitelistAction,
  saveAppAction,
  setAppGroupsAction,
} from '../actions';
import type { UserGroupSummary } from '@/lib/auth-groups';

const COLOR_PRESETS = [
  { name: 'Dashboard', hex: '#052e16' },
  { name: 'QMP Dark', hex: '#111827' },
  { name: 'Slate', hex: '#0f172a' },
  { name: 'Indigo', hex: '#1e1b4b' },
  { name: 'Burgundy', hex: '#450a0a' },
];

const EMPTY_FORM = {
  id: '',
  title: '',
  appUrl: '',
  redirectUrl: '',
  allowedRedirectUrlsText: '',
  backgroundColor: '#111827',
  logoUrl: 'https://ezegatica.com/assets/images/logo-256.png',
  adminOnly: false,
  whitelistOnly: false,
  isActive: true,
  environments: [
    { name: 'production', redirectUrl: '', appUrl: '', loginUrl: '', isDefault: true, whitelistOnly: false },
  ],
};

type EnvFormRow = {
  name: string;
  redirectUrl: string;
  appUrl: string;
  loginUrl: string;
  isDefault: boolean;
  whitelistOnly: boolean;
};

export default function AppsManager({ apps }: { apps: GatiApp[] }) {
  const router = useRouter();
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal inline groups state
  const [modalGroupsLoading, setModalGroupsLoading] = useState(false);
  const [appGroupIds, setAppGroupIds] = useState<string[]>([]);
  const [envGroupIds, setEnvGroupIds] = useState<Record<string, string[]>>({});

  // Whitelist modal state
  const [whitelistApp, setWhitelistApp] = useState<GatiApp | null>(null);
  const [whitelistEnv, setWhitelistEnv] = useState<string>('*');
  const [whitelistEntries, setWhitelistEntries] = useState<GatiWhitelistEntry[]>([]);
  const [allGroups, setAllGroups] = useState<UserGroupSummary[]>([]);
  const [assignedGroupIds, setAssignedGroupIds] = useState<string[]>([]);
  const [whitelistInput, setWhitelistInput] = useState('');
  const [whitelistLoading, setWhitelistLoading] = useState(false);

  async function openCreate() {
    setForm(EMPTY_FORM);
    setAppGroupIds([]);
    setEnvGroupIds({});
    setError(null);
    setModalMode('create');
    setModalGroupsLoading(true);
    try {
      setAllGroups(await listAllGroupsAction());
    } catch {
      // ignore if groups fail to preload
    } finally {
      setModalGroupsLoading(false);
    }
  }

  async function openEdit(app: GatiApp) {
    const envs: EnvFormRow[] =
      app.environments && app.environments.length > 0
        ? app.environments.map(e => ({
            name: e.name,
            redirectUrl: e.redirectUrl,
            appUrl: e.appUrl,
            loginUrl: (e as { loginUrl?: string | null }).loginUrl || '',
            isDefault: e.isDefault,
            whitelistOnly: Boolean((e as { whitelistOnly?: boolean }).whitelistOnly),
          }))
        : [
            {
              name: 'production',
              redirectUrl: app.redirectUrl,
              appUrl: app.appUrl || '',
              loginUrl: (app as { loginUrl?: string | null }).loginUrl || '',
              isDefault: true,
              whitelistOnly: false,
            },
          ];
    setForm({
      id: app.id,
      title: app.title,
      appUrl: app.appUrl || '',
      redirectUrl: app.redirectUrl,
      allowedRedirectUrlsText: app.allowedRedirectUrls.join('\n'),
      backgroundColor: app.backgroundColor,
      logoUrl: app.logoUrl,
      adminOnly: app.adminOnly,
      whitelistOnly: app.whitelistOnly,
      isActive: app.isActive,
      environments: envs,
    });
    setAppGroupIds([]);
    setEnvGroupIds({});
    setError(null);
    setModalMode('edit');
    setModalGroupsLoading(true);
    try {
      const [groups, assignments] = await Promise.all([
        listAllGroupsAction(),
        listAppGroupsAction(app.id),
      ]);
      setAllGroups(groups);
      const nextAppGroups: string[] = [];
      const nextEnvGroups: Record<string, string[]> = {};
      for (const a of assignments) {
        if (a.envName === '*') {
          nextAppGroups.push(a.id);
        } else {
          nextEnvGroups[a.envName] = [...(nextEnvGroups[a.envName] || []), a.id];
        }
      }
      setAppGroupIds(nextAppGroups);
      setEnvGroupIds(nextEnvGroups);
    } catch {
      // ignore preload errors
    } finally {
      setModalGroupsLoading(false);
    }
  }

  function toggleModalAppGroup(groupId: string) {
    setAppGroupIds(prev =>
      prev.includes(groupId) ? prev.filter(id => id !== groupId) : [...prev, groupId]
    );
  }

  function toggleModalEnvGroup(envName: string, groupId: string) {
    const key = envName.trim().toLowerCase();
    if (!key) return;
    setEnvGroupIds(prev => {
      const current = prev[key] || [];
      const next = current.includes(groupId)
        ? current.filter(id => id !== groupId)
        : [...current, groupId];
      return { ...prev, [key]: next };
    });
  }

  async function loadWhitelistScope(appId: string, envScope: string) {
    setWhitelistLoading(true);
    try {
      const [entries, groups, assigned] = await Promise.all([
        listWhitelistAction(appId),
        listAllGroupsAction(),
        listAppGroupsAction(appId, envScope),
      ]);
      setWhitelistEntries(entries);
      setAllGroups(groups);
      setAssignedGroupIds(assigned.map(g => g.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo cargar la whitelist');
    } finally {
      setWhitelistLoading(false);
    }
  }

  async function openWhitelist(app: GatiApp) {
    const firstRestrictedEnv = (app.environments as EnvFormRow[] | undefined)?.find(
      e => e.whitelistOnly
    );
    const initialScope = !app.whitelistOnly && firstRestrictedEnv ? firstRestrictedEnv.name : '*';
    setWhitelistApp(app);
    setWhitelistEnv(initialScope);
    setWhitelistEntries([]);
    setAssignedGroupIds([]);
    setWhitelistInput('');
    await loadWhitelistScope(app.id, initialScope);
  }

  async function handleScopeChange(nextScope: string) {
    if (!whitelistApp) return;
    setWhitelistEnv(nextScope);
    setWhitelistLoading(true);
    try {
      const assigned = await listAppGroupsAction(whitelistApp.id, nextScope);
      setAssignedGroupIds(assigned.map(g => g.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudieron cargar los grupos');
    } finally {
      setWhitelistLoading(false);
    }
  }

  async function handleToggleGroup(groupId: string) {
    if (!whitelistApp) return;
    const nextIds = assignedGroupIds.includes(groupId)
      ? assignedGroupIds.filter(id => id !== groupId)
      : [...assignedGroupIds, groupId];
    setAssignedGroupIds(nextIds);
    setWhitelistLoading(true);
    try {
      await setAppGroupsAction(whitelistApp.id, nextIds, whitelistEnv);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudieron guardar los grupos');
    } finally {
      setWhitelistLoading(false);
    }
  }

  async function handleAddWhitelist(e: FormEvent) {
    e.preventDefault();
    if (!whitelistApp) return;
    const emails = whitelistInput
      .split(/[\n,;\s]+/)
      .map(s => s.trim().toLowerCase())
      .filter(Boolean);
    if (emails.length === 0) return;

    setWhitelistLoading(true);
    try {
      const next = await addWhitelistAction(whitelistApp.id, emails);
      setWhitelistEntries(next);
      setWhitelistInput('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error agregando emails');
    } finally {
      setWhitelistLoading(false);
    }
  }

  async function handleRemoveWhitelist(email: string) {
    if (!whitelistApp) return;
    setWhitelistLoading(true);
    try {
      const next = await removeWhitelistAction(whitelistApp.id, email);
      setWhitelistEntries(next);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error quitando email');
    } finally {
      setWhitelistLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!modalMode) return;
    setBusy(true);
    setError(null);

    const allowedRedirectUrls = form.allowedRedirectUrlsText
      .split(/[\n,]/)
      .map(s => s.trim())
      .filter(Boolean);

    const cleanedEnvs = form.environments
      .map(e => ({
        name: e.name.trim().toLowerCase(),
        redirectUrl: e.redirectUrl.trim(),
        appUrl: e.appUrl.trim() || undefined,
        loginUrl: e.loginUrl.trim() || undefined,
        isDefault: e.isDefault,
        whitelistOnly: Boolean(e.whitelistOnly),
      }))
      .filter(e => e.name && e.redirectUrl);

    const defaultEnv = cleanedEnvs.find(e => e.isDefault) || cleanedEnvs[0];
    const primaryRedirect = defaultEnv?.redirectUrl || form.redirectUrl.trim();
    const primaryAppUrl = defaultEnv?.appUrl || form.appUrl.trim() || undefined;
    const primaryLoginUrl = defaultEnv?.loginUrl || undefined;

    try {
      const targetAppId = form.id.trim().toLowerCase();
      await saveAppAction(modalMode, {
        id: targetAppId,
        title: form.title.trim(),
        appUrl: primaryAppUrl,
        loginUrl: primaryLoginUrl,
        redirectUrl: primaryRedirect,
        allowedRedirectUrls:
          allowedRedirectUrls.length > 0 ? allowedRedirectUrls : [primaryRedirect],
        backgroundColor: form.backgroundColor,
        logoUrl: form.logoUrl.trim() || 'https://ezegatica.com/assets/images/logo-256.png',
        adminOnly: form.adminOnly,
        whitelistOnly: form.whitelistOnly,
        isActive: form.isActive,
        environments:
          cleanedEnvs.length > 0
            ? (cleanedEnvs as UpsertAppInput['environments'])
            : undefined,
      } as UpsertAppInput & { id: string });

      const groupSaves: Promise<unknown>[] = [];
      if (form.whitelistOnly || modalMode === 'edit') {
        groupSaves.push(setAppGroupsAction(targetAppId, appGroupIds, '*'));
      }
      for (const envItem of cleanedEnvs) {
        if (envItem.whitelistOnly) {
          groupSaves.push(
            setAppGroupsAction(targetAppId, envGroupIds[envItem.name] || [], envItem.name)
          );
        }
      }
      if (groupSaves.length > 0) {
        await Promise.all(groupSaves);
      }

      setModalMode(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la aplicación');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(appId: string) {
    if (!confirm(`¿Eliminar la aplicación "${appId}"?`)) return;
    setBusy(true);
    try {
      await deleteAppAction(appId);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo eliminar');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 mt-6 max-w-7xl mx-auto">
      <div className="sm:flex sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold leading-6 text-gray-900">
            Aplicaciones SSO
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Configurá título, color de fondo, URLs permitidas, whitelist beta y acceso de administradores sin re-desplegar.
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <button
            type="button"
            onClick={openCreate}
            className="rounded-md bg-gray-900 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-black"
          >
            + Nueva App
          </button>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-lg bg-white shadow ring-1 ring-black/5">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="py-3.5 pl-4 pr-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                App
              </th>
              <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                Redirect URL
              </th>
              <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                Acceso
              </th>
              <th className="py-3.5 pl-3 pr-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {apps.map(app => (
              <tr key={app.id}>
                <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm">
                  <div className="flex items-center gap-3">
                    <img
                      src={app.logoUrl}
                      alt={app.title}
                      className="h-9 w-9 rounded-md object-contain p-1"
                      style={{ backgroundColor: app.backgroundColor }}
                    />
                    <div>
                      <div className="font-semibold text-gray-900">{app.title}</div>
                      <div className="font-mono text-xs text-gray-500">{app.id}</div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-4 text-xs text-gray-500 max-w-xs">
                  <div className="truncate">{app.redirectUrl}</div>
                  {app.environments && app.environments.length > 0 && (
                    <div className="mt-1">
                      <span
                        title={app.environments.map(e => e.name).join(', ')}
                        className="inline-flex rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-700"
                      >
                        {app.environments.length}{' '}
                        {app.environments.length === 1 ? 'ambiente' : 'ambientes'}
                      </span>
                    </div>
                  )}
                </td>
                <td className="whitespace-nowrap px-3 py-4 text-sm">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        app.adminOnly
                          ? 'bg-amber-100 text-amber-800'
                          : app.whitelistOnly
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {app.adminOnly
                        ? 'Solo Admins'
                        : app.whitelistOnly
                          ? 'Beta (Whitelist)'
                          : 'Pública'}
                    </span>
                    {!app.isActive && (
                      <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                        Inactiva
                      </span>
                    )}
                  </div>
                </td>
                <td className="whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium space-x-2">
                  {!app.adminOnly &&
                    (app.whitelistOnly ||
                      (app.environments as EnvFormRow[] | undefined)?.some(
                        e => e.whitelistOnly
                      )) && (
                      <button
                        type="button"
                        onClick={() => void openWhitelist(app)}
                        className="rounded-md bg-purple-50 px-2.5 py-1.5 text-xs font-semibold text-purple-800 ring-1 ring-inset ring-purple-200 hover:bg-purple-100"
                      >
                        Whitelist
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => openEdit(app)}
                    className="rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50"
                  >
                    Editar
                  </button>
                  {app.id === 'dashboard' ? (
                    <span
                      title="La aplicación principal Dashboard está protegida contra eliminación"
                      className="inline-block px-2 py-1 text-[11px] font-medium text-gray-400"
                    >
                      Protegida
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(app.id)}
                      className="rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200 hover:bg-red-50"
                    >
                      Eliminar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-2xl grid grid-cols-1 md:grid-cols-2 gap-6">
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <h2 className="text-lg font-semibold text-gray-900">
                {modalMode === 'create' ? 'Nueva aplicación' : `Editar ${form.id}`}
              </h2>
              {error && (
                <div className="rounded-md bg-red-50 p-2.5 text-xs text-red-700">{error}</div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700">ID (slug)</label>
                <input
                  type="text"
                  required
                  disabled={modalMode === 'edit'}
                  pattern="[a-z0-9-]+"
                  value={form.id}
                  onChange={e => setForm({ ...form, id: e.target.value })}
                  placeholder="ej. que-me-pongo"
                  className="mt-1 block w-full rounded-md border-gray-300 text-sm disabled:bg-gray-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">Título del Login</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="ej. ¿Qué me pongo?"
                  className="mt-1 block w-full rounded-md border-gray-300 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-gray-700">
                    Ambientes (production, preview, development, local...)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        environments: [
                          ...form.environments,
                          { name: '', redirectUrl: '', appUrl: '', loginUrl: '', isDefault: false, whitelistOnly: false },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-gray-900 hover:underline"
                  >
                    + Agregar ambiente
                  </button>
                </div>
                <div className="mt-1.5 space-y-2 max-h-44 overflow-y-auto pr-1">
                  {form.environments.map((envItem, idx) => (
                    <div
                      key={idx}
                      className="rounded-md border border-gray-200 bg-gray-50 p-2 space-y-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          required
                          placeholder="nombre (ej. preview)"
                          pattern="[a-z0-9-]+"
                          value={envItem.name}
                          onChange={e => {
                            const next = [...form.environments];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setForm({ ...form, environments: next });
                          }}
                          className="w-28 rounded border-gray-300 text-xs font-mono"
                        />
                        <label className="flex items-center gap-1 text-[11px] text-gray-700">
                          <input
                            type="radio"
                            name="default-env"
                            checked={envItem.isDefault}
                            onChange={() => {
                              const next = form.environments.map((item, j) => ({
                                ...item,
                                isDefault: j === idx,
                              }));
                              setForm({ ...form, environments: next });
                            }}
                          />
                          Default
                        </label>
                        <label className="flex items-center gap-1 text-[11px] text-purple-700">
                          <input
                            type="checkbox"
                            checked={Boolean((envItem as EnvFormRow).whitelistOnly)}
                            onChange={e => {
                              const next = [...form.environments];
                              next[idx] = {
                                ...next[idx],
                                whitelistOnly: e.target.checked,
                              } as EnvFormRow;
                              setForm({ ...form, environments: next });
                            }}
                          />
                          Restringido
                        </label>
                        {form.environments.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = form.environments.filter((_, j) => j !== idx);
                              if (!next.some(i => i.isDefault) && next[0]) next[0].isDefault = true;
                              setForm({ ...form, environments: next });
                            }}
                            className="ml-auto text-[11px] font-semibold text-red-600 hover:text-red-800"
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                      <input
                        type="url"
                        required
                        placeholder="Redirect URL (ej. https://.../api/auth/callback)"
                        value={envItem.redirectUrl}
                        onChange={e => {
                          const next = [...form.environments];
                          next[idx] = { ...next[idx], redirectUrl: e.target.value };
                          setForm({ ...form, environments: next });
                        }}
                        className="block w-full rounded border-gray-300 text-xs"
                      />
                      <input
                        type="url"
                        placeholder="App URL (opcional, ej. https://...)"
                        value={envItem.appUrl}
                        onChange={e => {
                          const next = [...form.environments];
                          next[idx] = { ...next[idx], appUrl: e.target.value };
                          setForm({ ...form, environments: next });
                        }}
                        className="block w-full rounded border-gray-300 text-xs"
                      />
                      <input
                        type="url"
                        placeholder="Login URL directo (opcional, ej. https://.../api/auth/login)"
                        value={envItem.loginUrl}
                        onChange={e => {
                          const next = [...form.environments];
                          next[idx] = { ...next[idx], loginUrl: e.target.value };
                          setForm({ ...form, environments: next });
                        }}
                        className="block w-full rounded border-gray-300 text-xs"
                      />
                      {envItem.whitelistOnly && (
                        <div className="rounded border border-purple-200 bg-purple-50/70 p-2 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-purple-900">
                              Grupos permitidos en {envItem.name || 'este ambiente'}
                            </span>
                            <span className="text-[10px] text-purple-700">
                              {(envGroupIds[envItem.name.trim().toLowerCase()] || []).length} sel.
                            </span>
                          </div>
                          {modalGroupsLoading ? (
                            <p className="text-[11px] text-purple-700">Cargando grupos...</p>
                          ) : allGroups.length === 0 ? (
                            <p className="text-[11px] text-purple-800">
                              No hay grupos creados. Crealos en{' '}
                              <a href="/dashboard/groups" className="underline font-semibold">
                                Grupos
                              </a>
                              .
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {allGroups.map(g => {
                                const envKey = envItem.name.trim().toLowerCase();
                                const checked = (envGroupIds[envKey] || []).includes(g.id);
                                return (
                                  <button
                                    key={g.id}
                                    type="button"
                                    onClick={() => toggleModalEnvGroup(envKey, g.id)}
                                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium border transition ${
                                      checked
                                        ? 'border-purple-600 bg-purple-700 text-white'
                                        : 'border-purple-200 bg-white text-purple-900 hover:bg-purple-100'
                                    }`}
                                  >
                                    {checked ? '✓ ' : '+ '}
                                    {g.name} ({g.memberCount})
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">Logo URL</label>
                <input
                  type="url"
                  value={form.logoUrl}
                  onChange={e => setForm({ ...form, logoUrl: e.target.value })}
                  className="mt-1 block w-full rounded-md border-gray-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700">
                  Color de fondo
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={form.backgroundColor}
                    onChange={e => setForm({ ...form, backgroundColor: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-gray-300 p-0.5"
                  />
                  <input
                    type="text"
                    value={form.backgroundColor}
                    onChange={e => setForm({ ...form, backgroundColor: e.target.value })}
                    className="block w-28 rounded-md border-gray-300 font-mono text-xs"
                  />
                  <div className="flex gap-1">
                    {COLOR_PRESETS.map(p => (
                      <button
                        key={p.hex}
                        type="button"
                        title={p.name}
                        onClick={() => setForm({ ...form, backgroundColor: p.hex })}
                        className="h-6 w-6 rounded-full border border-white ring-1 ring-gray-300"
                        style={{ backgroundColor: p.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={form.adminOnly}
                    onChange={e =>
                      setForm({
                        ...form,
                        adminOnly: e.target.checked,
                        whitelistOnly: e.target.checked ? false : form.whitelistOnly,
                      })
                    }
                    className="rounded border-gray-300 text-gray-900"
                  />
                  Solo Admins
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={form.whitelistOnly}
                    onChange={e =>
                      setForm({
                        ...form,
                        whitelistOnly: e.target.checked,
                        adminOnly: e.target.checked ? false : form.adminOnly,
                      })
                    }
                    className="rounded border-gray-300 text-purple-700"
                  />
                  Beta (Whitelist)
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={e => setForm({ ...form, isActive: e.target.checked })}
                    className="rounded border-gray-300 text-gray-900"
                  />
                  Activa
                </label>
              </div>

              {form.whitelistOnly && (
                <div className="rounded-md border border-purple-200 bg-purple-50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-purple-900">
                      Grupos permitidos en toda la app ({appGroupIds.length} seleccionados)
                    </span>
                    {modalMode === 'edit' && (
                      <button
                        type="button"
                        onClick={() => {
                          const current = apps.find(a => a.id === form.id);
                          setModalMode(null);
                          if (current) void openWhitelist(current);
                        }}
                        className="text-[11px] font-semibold text-purple-800 underline hover:text-purple-950"
                      >
                        También agregar emails
                      </button>
                    )}
                  </div>
                  {modalGroupsLoading ? (
                    <p className="text-xs text-purple-700">Cargando grupos...</p>
                  ) : allGroups.length === 0 ? (
                    <p className="text-xs text-purple-800">
                      No hay grupos creados. Creá grupos en{' '}
                      <a href="/dashboard/groups" className="underline font-semibold">
                        Grupos
                      </a>
                      .
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {allGroups.map(g => {
                        const checked = appGroupIds.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => toggleModalAppGroup(g.id)}
                            className={`rounded-full px-2.5 py-1 text-xs font-medium border transition ${
                              checked
                                ? 'border-purple-600 bg-purple-700 text-white'
                                : 'border-purple-200 bg-white text-purple-900 hover:bg-purple-100'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '}
                            {g.name} ({g.memberCount})
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-md bg-gray-900 px-4 py-1.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
                >
                  {busy ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>

            {/* Live Miniature Login Preview */}
            <div className="flex flex-col">
              <span className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                Vista previa en vivo
              </span>
              <div
                className="flex flex-1 flex-col items-center justify-center rounded-xl p-6 transition-colors"
                style={{ backgroundColor: form.backgroundColor }}
              >
                <img
                  src={form.logoUrl || 'https://ezegatica.com/assets/images/logo-256.png'}
                  alt="Preview"
                  className="h-14 w-14 rounded-lg object-contain"
                />
                <p className="mt-3 text-base font-bold text-white">
                  {form.title || 'Mi Aplicación'}
                </p>
                {form.adminOnly ? (
                  <span className="mt-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium text-white">
                    Acceso exclusivo administradores
                  </span>
                ) : form.whitelistOnly ? (
                  <span className="mt-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-medium text-white">
                    Beta privada (Whitelist)
                  </span>
                ) : null}
                <div className="mt-4 w-full max-w-[240px] rounded-lg bg-white p-4 shadow-lg space-y-2.5">
                  <div className="h-6 rounded border border-gray-200 bg-gray-50" />
                  <div className="h-6 rounded border border-gray-200 bg-gray-50" />
                  <div className="h-7 rounded bg-gray-900 text-center text-[11px] font-semibold leading-7 text-white">
                    Iniciar sesión
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {whitelistApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Acceso y Whitelist — {whitelistApp.title}
                </h2>
                <p className="text-xs text-gray-500">
                  Asigná grupos de usuarios (por ambiente o para toda la app) o correos individuales.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWhitelistApp(null)}
                className="text-sm text-gray-500 hover:text-gray-900"
              >
                Cerrar
              </button>
            </div>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-gray-700">Grupos para:</span>
                <select
                  value={whitelistEnv}
                  onChange={e => void handleScopeChange(e.target.value)}
                  className="rounded-md border-gray-300 bg-white text-xs"
                >
                  <option value="*">Toda la app (*)</option>
                  {(whitelistApp.environments || []).map(envItem => (
                    <option key={envItem.name} value={envItem.name}>
                      Ambiente: {envItem.name}
                      {(envItem as EnvFormRow).whitelistOnly ? ' (restringido)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {allGroups.length === 0 ? (
                <p className="text-xs text-gray-500">
                  No hay grupos creados. Creá grupos en la pestaña &quot;Grupos&quot;.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {allGroups.map(group => {
                    const checked = assignedGroupIds.includes(group.id);
                    return (
                      <label
                        key={group.id}
                        className={`flex cursor-pointer items-center justify-between rounded-md border px-2.5 py-2 text-xs transition ${
                          checked
                            ? 'border-purple-300 bg-purple-50 text-purple-900'
                            : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={whitelistLoading}
                            onChange={() => void handleToggleGroup(group.id)}
                          />
                          {group.name}
                        </span>
                        <span className="text-[11px] text-gray-400">{group.memberCount}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-700">Correos individuales (toda la app)</p>
              <form onSubmit={handleAddWhitelist} className="flex gap-2">
                <input
                  type="text"
                  placeholder="email@ejemplo.com (podés separar varios por coma)"
                  value={whitelistInput}
                  onChange={e => setWhitelistInput(e.target.value)}
                  className="block w-full rounded-md border-gray-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={whitelistLoading}
                  className="shrink-0 rounded-md bg-gray-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
                >
                  Agregar
                </button>
              </form>
            </div>

            <div className="max-h-48 overflow-y-auto rounded-md border border-gray-200 divide-y divide-gray-200">
              {whitelistLoading && whitelistEntries.length === 0 ? (
                <p className="p-3 text-sm text-gray-500">Cargando...</p>
              ) : whitelistEntries.length === 0 ? (
                <p className="p-3 text-sm text-gray-500">No hay correos en la whitelist aún.</p>
              ) : (
                whitelistEntries.map(entry => (
                  <div
                    key={entry.email}
                    className="flex items-center justify-between px-3 py-2 text-sm"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{entry.email}</p>
                      {entry.addedBy && (
                        <p className="text-xs text-gray-400">Agregado por {entry.addedBy}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={whitelistLoading}
                      onClick={() => void handleRemoveWhitelist(entry.email)}
                      className="text-xs font-semibold text-red-600 hover:text-red-800"
                    >
                      Quitar
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
