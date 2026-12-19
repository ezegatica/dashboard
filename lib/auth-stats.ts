import { gatiAuthConfig } from './auth';

export type StatsRange = '7d' | '30d' | '90d' | '12m';

export interface AuthStatsSummary {
  totalUsers: number;
  newUsers30d: number;
  verifiedUsers: number;
  disabledUsers: number;
  totpEnabledUsers: number;
  passkeyUsers: number;
  googleUsers: number;
  passwordUsers: number;
  activeSessionsNow: number;
  activeAppsCount: number;
  dauToday: number;
  mau30d: number;
  eventsInRange: number;
}

export interface DailyStatPoint {
  day: string;
  activeUsers: number;
  logins: number;
  refreshes: number;
  newUsers: number;
}

export interface MonthlyStatPoint {
  month: string;
  activeUsers: number;
  newUsers: number;
  events: number;
}

export interface AppStatPoint {
  appId: string;
  title: string;
  isActive: boolean;
  activeSessions: number;
  uniqueUsers: number;
  grants: number;
  refreshes: number;
}

export interface AuthMethodsStats {
  google: number;
  password: number;
  passkey: number;
  totpEnabled: number;
  verified: number;
  totalUsers: number;
}

export interface AuthStatsResponse {
  range: StatsRange;
  generatedAt: number;
  today: string;
  currentMonth: string;
  summary: AuthStatsSummary;
  daily: DailyStatPoint[];
  monthly: MonthlyStatPoint[];
  byApp: AppStatPoint[];
  authMethods: AuthMethodsStats;
}

function baseUrl(): string {
  return gatiAuthConfig.issuerUrl.replace(/\/+$/, '');
}

export async function getAuthStats(
  accessToken: string,
  range: StatsRange = '30d'
): Promise<AuthStatsResponse> {
  const safeRange: StatsRange =
    range === '7d' || range === '90d' || range === '12m' ? range : '30d';

  const res = await fetch(`${baseUrl()}/api/stats?range=${safeRange}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => null)) as
    | AuthStatsResponse
    | { error?: string }
    | null;

  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `SSO stats request failed (${res.status})`;
    throw new Error(msg);
  }

  return data as AuthStatsResponse;
}
