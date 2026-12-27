import React from 'react';
import { requireAdmin } from '@gati/auth/nextjs';
import { gatiAuthConfig } from '@/lib/auth';
import { getQmpEdgeConfigAdmin } from '@/lib/qmp-edge-config';
import QmpEdgeConfigManager from './_components/QmpEdgeConfigManager';
import QmpPushTrigger from './_components/QmpPushTrigger';

export const dynamic = 'force-dynamic';

export default async function QmpPage() {
  await requireAdmin(gatiAuthConfig);
  const { config, canWrite, edgeConfigId } = await getQmpEdgeConfigAdmin();

  return (
    <div className="space-y-8">
      <QmpEdgeConfigManager
        initialConfig={config}
        canWrite={canWrite}
        edgeConfigId={edgeConfigId}
      />
      <QmpPushTrigger />
    </div>
  );
}
