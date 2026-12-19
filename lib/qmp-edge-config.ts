import { getAll } from '@vercel/edge-config';

export const QMP_EDGE_CONFIG_ID =
  process.env.VERCEL_EDGE_CONFIG_ID || 'ecfg_0mdpt5hlpyod3w1f3eakwxmhgugy';
export const QMP_TEAM_ID =
  process.env.VERCEL_TEAM_ID || 'team_QOmjWfD66MIxprTl1A1CVULQ';

export interface QmpConfigValues {
  aviso_qmp: string;
  read_only_mode: boolean;
  maintenance_message: string;
  rate_limit_minutes: number;
  trips_enabled: boolean;
  push_enabled: boolean;
  public_api_enabled: boolean;
}

export interface QmpConfigResponse {
  canWrite: boolean;
  edgeConfigId: string;
  config: QmpConfigValues;
}

function parseBool(value: unknown, fallback: boolean): boolean {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return fallback;
}

function normalizeConfig(raw: Record<string, unknown>): QmpConfigValues {
  const rate = Number(raw.rate_limit_minutes);
  return {
    aviso_qmp:
      typeof raw.aviso_qmp === 'string'
        ? raw.aviso_qmp
        : raw.aviso_qmp
          ? String(raw.aviso_qmp)
          : '',
    read_only_mode: parseBool(raw.read_only_mode, false),
    maintenance_message:
      typeof raw.maintenance_message === 'string' ? raw.maintenance_message : '',
    rate_limit_minutes:
      Number.isFinite(rate) && rate >= 1 && rate <= 1440 ? Math.round(rate) : 30,
    trips_enabled: parseBool(raw.trips_enabled, true),
    push_enabled: parseBool(raw.push_enabled, true),
    public_api_enabled: parseBool(raw.public_api_enabled, true),
  };
}

export async function getQmpEdgeConfigAdmin(): Promise<QmpConfigResponse> {
  const apiToken = process.env.VERCEL_API_TOKEN;
  if (apiToken) {
    const url = new URL(
      `https://api.vercel.com/v1/edge-config/${QMP_EDGE_CONFIG_ID}/items`
    );
    url.searchParams.set('teamId', QMP_TEAM_ID);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${apiToken}` },
      cache: 'no-store',
    });

    if (res.ok) {
      const items = (await res.json()) as Array<{ key: string; value: unknown }>;
      const map: Record<string, unknown> = {};
      for (const item of items) {
        map[item.key] = item.value;
      }
      return {
        canWrite: true,
        edgeConfigId: QMP_EDGE_CONFIG_ID,
        config: normalizeConfig(map),
      };
    }
  }

  try {
    const items = await getAll([
      'aviso_qmp',
      'read_only_mode',
      'maintenance_message',
      'rate_limit_minutes',
      'trips_enabled',
      'push_enabled',
      'public_api_enabled',
    ]);
    return {
      canWrite: Boolean(apiToken),
      edgeConfigId: QMP_EDGE_CONFIG_ID,
      config: normalizeConfig(
        (items || {}) as unknown as Record<string, unknown>
      ),
    };
  } catch {
    return {
      canWrite: Boolean(apiToken),
      edgeConfigId: QMP_EDGE_CONFIG_ID,
      config: normalizeConfig({}),
    };
  }
}

export async function patchQmpEdgeConfig(
  updates: Partial<QmpConfigValues>
): Promise<QmpConfigValues> {
  const apiToken = process.env.VERCEL_API_TOKEN;
  if (!apiToken) {
    throw new Error(
      'Falta la variable de entorno VERCEL_API_TOKEN en dashboard para escribir en Edge Config.'
    );
  }

  const items: Array<{ operation: 'upsert'; key: string; value: unknown }> = [];
  if (typeof updates.aviso_qmp === 'string') {
    items.push({ operation: 'upsert', key: 'aviso_qmp', value: updates.aviso_qmp });
  }
  if (typeof updates.read_only_mode === 'boolean') {
    items.push({
      operation: 'upsert',
      key: 'read_only_mode',
      value: updates.read_only_mode,
    });
  }
  if (typeof updates.maintenance_message === 'string') {
    items.push({
      operation: 'upsert',
      key: 'maintenance_message',
      value: updates.maintenance_message,
    });
  }
  if (updates.rate_limit_minutes !== undefined) {
    const rate = Math.round(Number(updates.rate_limit_minutes));
    if (!Number.isFinite(rate) || rate < 1 || rate > 1440) {
      throw new Error('rate_limit_minutes debe estar entre 1 y 1440.');
    }
    items.push({
      operation: 'upsert',
      key: 'rate_limit_minutes',
      value: rate,
    });
  }
  if (typeof updates.trips_enabled === 'boolean') {
    items.push({
      operation: 'upsert',
      key: 'trips_enabled',
      value: updates.trips_enabled,
    });
  }
  if (typeof updates.push_enabled === 'boolean') {
    items.push({
      operation: 'upsert',
      key: 'push_enabled',
      value: updates.push_enabled,
    });
  }
  if (typeof updates.public_api_enabled === 'boolean') {
    items.push({
      operation: 'upsert',
      key: 'public_api_enabled',
      value: updates.public_api_enabled,
    });
  }

  if (items.length === 0) {
    const current = await getQmpEdgeConfigAdmin();
    return current.config;
  }

  const url = new URL(
    `https://api.vercel.com/v1/edge-config/${QMP_EDGE_CONFIG_ID}/items`
  );
  url.searchParams.set('teamId', QMP_TEAM_ID);

  const res = await fetch(url.toString(), {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ items }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Vercel Edge Config error (${res.status}): ${body}`);
  }

  const fresh = await getQmpEdgeConfigAdmin();
  return fresh.config;
}
