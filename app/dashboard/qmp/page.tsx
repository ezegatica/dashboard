import React from 'react';
import { getQmpEdgeConfigAdmin } from '@/lib/qmp-edge-config';
import QmpEdgeConfigManager from './_components/QmpEdgeConfigManager';

export const dynamic = 'force-dynamic';

export default async function QmpPage() {
  const { config, canWrite, edgeConfigId } = await getQmpEdgeConfigAdmin();

  return (
    <QmpEdgeConfigManager
      initialConfig={config}
      canWrite={canWrite}
      edgeConfigId={edgeConfigId}
    />
  );
}
