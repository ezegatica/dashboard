import { NextRequest, NextResponse } from 'next/server';
import { authenticateMcpAdmin, handleMcpJsonRpc } from '@/lib/mcp/server';

export const dynamic = 'force-dynamic';

function buildWwwAuthenticate(request: NextRequest): string {
  const origin = new URL(request.url).origin;
  return `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`;
}

export async function POST(request: NextRequest) {
  const auth = await authenticateMcpAdmin(request);
  if ('error' in auth) {
    return NextResponse.json(
      { error: auth.error },
      {
        status: auth.status,
        headers:
          auth.status === 401
            ? { 'WWW-Authenticate': buildWwwAuthenticate(request) }
            : undefined,
      }
    );
  }

  const body = await request.json().catch(() => null);
  const { status, body: rpcBody } = await handleMcpJsonRpc(body, auth.token);
  if (status === 202 || rpcBody === null) {
    return new NextResponse(null, { status: 202 });
  }
  return NextResponse.json(rpcBody, { status });
}

export async function GET(request: NextRequest) {
  const auth = await authenticateMcpAdmin(request);
  if ('error' in auth) {
    return NextResponse.json(
      { error: auth.error },
      {
        status: auth.status,
        headers:
          auth.status === 401
            ? { 'WWW-Authenticate': buildWwwAuthenticate(request) }
            : undefined,
      }
    );
  }
  return NextResponse.json({
    server: 'gati-dashboard-mcp',
    transport: 'streamable-http',
    endpoint: '/api/mcp',
    admin: auth.user.email,
  });
}
