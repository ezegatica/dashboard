import { createGatiMiddleware } from '@gati/auth/nextjs';
import { gatiAuthConfig } from './lib/auth';

export default createGatiMiddleware({
  ...gatiAuthConfig,
  protectedPaths: ['/dashboard'],
  apiPaths: ['/api'],
  publicPaths: ['/api/auth', '/api/public', '/api/mcp', '/.well-known'],
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
