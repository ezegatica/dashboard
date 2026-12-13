'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { GatiUser } from '@gati/auth';
import type { UserGroupDetail, UserGroupSummary } from '@/lib/auth-groups';
import {
  addGroupMemberAction,
  createGroupAction,
  deleteGroupAction,
  getGroupDetailAction,
  removeGroupMemberAction,
} from '../actions';

export default function GroupsManager({
  initialGroups,
  users,
}: {
  initialGroups: UserGroupSummary[];
  users: GatiUser[];
}) {
  const router = useRouter();
  const [groups, setGroups] = useState<UserGroupSummary[]>(initialGroups);
  const [selected, setSelected] = useState<UserGroupDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function selectGroup(groupId: string) {
    setLoadingDetail(true);
    setError(null);
    try {
      const detail = await getGroupDetailAction(groupId);
      setSelected(detail);
      setSelectedUserId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el grupo');
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createGroupAction({
        name: newName.trim(),
        description: newDesc.trim() || null,
      });
      setGroups(prev => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewName('');
      setNewDesc('');
      router.refresh();
      await selectGroup(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando grupo');
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(group: UserGroupSummary) {
    if (!confirm(`¿Eliminar el grupo "${group.name}"? Se quitará de las whitelists asociadas.`)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteGroupAction(group.id);
      setGroups(prev => prev.filter(g => g.id !== group.id));
      if (selected?.id === group.id) {
        setSelected(null);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error eliminando grupo');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!selected || !selectedUserId) return;
    setBusy(true);
    setError(null);
    try {
      const detail = await addGroupMemberAction(selected.id, selectedUserId);
      setSelected(detail);
      setGroups(prev =>
        prev.map(g => (g.id === detail.id ? { ...g, memberCount: detail.members.length } : g))
      );
      setSelectedUserId('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error agregando miembro');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveMember(userId: string) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      const detail = await removeGroupMemberAction(selected.id, userId);
      setSelected(detail);
      setGroups(prev =>
        prev.map(g => (g.id === detail.id ? { ...g, memberCount: detail.members.length } : g))
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error quitando miembro');
    } finally {
      setBusy(false);
    }
  }

  const memberIds = new Set(selected?.members.map(m => m.id) || []);
  const availableUsers = users.filter(u => !memberIds.has(u.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Grupos de usuarios</h1>
        <p className="mt-1 text-sm text-gray-500">
          Agrupá usuarios para darles acceso a aplicaciones o sub-ambientes restringidos desde la whitelist.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-3"
          >
            <h2 className="text-sm font-semibold text-gray-900">Nuevo grupo</h2>
            <input
              type="text"
              required
              placeholder="Nombre (ej. Beta Testers)"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className="block w-full rounded-md border-gray-300 text-sm"
            />
            <input
              type="text"
              placeholder="Descripción (opcional)"
              value={newDesc}
              onChange={e => setNewDesc(e.target.value)}
              className="block w-full rounded-md border-gray-300 text-sm"
            />
            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-md bg-gray-900 px-3 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
            >
              {creating ? 'Creando...' : 'Crear grupo'}
            </button>
          </form>

          <div className="rounded-xl border border-gray-200 bg-white shadow-sm divide-y divide-gray-200">
            {groups.length === 0 ? (
              <p className="p-4 text-sm text-gray-500">No hay grupos creados aún.</p>
            ) : (
              groups.map(group => {
                const active = selected?.id === group.id;
                return (
                  <div
                    key={group.id}
                    className={`flex items-center justify-between p-3.5 transition ${
                      active ? 'bg-gray-50' : 'hover:bg-gray-50/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void selectGroup(group.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-semibold text-gray-900">{group.name}</p>
                      <p className="truncate text-xs text-gray-500">
                        {group.memberCount} {group.memberCount === 1 ? 'miembro' : 'miembros'}
                        {group.description ? ` · ${group.description}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(group)}
                      className="ml-2 text-xs font-semibold text-red-600 hover:text-red-800"
                    >
                      Eliminar
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            {loadingDetail ? (
              <p className="text-sm text-gray-500">Cargando miembros...</p>
            ) : !selected ? (
              <p className="text-sm text-gray-500">
                Seleccioná un grupo de la izquierda para ver y administrar sus miembros.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">{selected.name}</h2>
                  <p className="text-xs text-gray-500">
                    ID: <span className="font-mono">{selected.id}</span>
                    {selected.description ? ` · ${selected.description}` : ''}
                  </p>
                </div>

                <form onSubmit={handleAddMember} className="flex gap-2">
                  <select
                    value={selectedUserId}
                    onChange={e => setSelectedUserId(e.target.value)}
                    className="block w-full rounded-md border-gray-300 text-sm"
                  >
                    <option value="">Seleccionar usuario para agregar...</option>
                    {availableUsers.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.email} {u.displayName ? `(${u.displayName})` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={busy || !selectedUserId}
                    className="shrink-0 rounded-md bg-gray-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
                  >
                    Agregar
                  </button>
                </form>

                <div className="divide-y divide-gray-200 rounded-md border border-gray-200">
                  {selected.members.length === 0 ? (
                    <p className="p-3 text-sm text-gray-500">Este grupo no tiene miembros aún.</p>
                  ) : (
                    selected.members.map(m => (
                      <div key={m.id} className="flex items-center justify-between px-3 py-2.5 text-sm">
                        <div>
                          <p className="font-medium text-gray-900">{m.email}</p>
                          <p className="text-xs text-gray-500">
                            {m.name || 'Sin nombre'} · {m.role}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemoveMember(m.id)}
                          className="text-xs font-semibold text-red-600 hover:text-red-800"
                        >
                          Quitar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
