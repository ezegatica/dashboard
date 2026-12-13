import { NextRequest, NextResponse } from 'next/server';
import { gatiAuthConfig } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  return NextResponse.json({
    resource: `${origin}/api/mcp`,
    authorization_servers: [gatiAuthConfig.issuerUrl.replace(/\/+$/, '')],
    bearer_methods_supported: ['header'],
    scopes_supported: ['admin'],
  });
}
