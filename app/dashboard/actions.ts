'use server';

import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import {
  getAuthStats,
  type AuthStatsResponse,
  type StatsRange,
} from '@/lib/auth-stats';

export async function fetchDashboardStats(
  range: StatsRange
): Promise<AuthStatsResponse> {
  const session = await requireAdmin(gatiAuthConfig);
  return getAuthStats(session.accessToken, range);
}
