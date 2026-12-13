import { GatiAdminClient } from '@gati/auth';
import type { GatiNextConfig } from '@gati/auth/nextjs';

const isVercel = Boolean(process.env.NEXT_PUBLIC_VERCEL_ENV);

export const gatiAuthConfig: GatiNextConfig = {
	issuerUrl:
		process.env.NEXT_PUBLIC_SSO_URL ||
		(isVercel ? 'https://sso.eze.net.ar' : 'http://127.0.0.1:8787'),
	loginUiUrl:
		process.env.NEXT_PUBLIC_SSO_UI_URL ||
		process.env.NEXT_PUBLIC_SSO_URL ||
		(isVercel ? 'https://sso.eze.net.ar' : 'http://localhost:5173'),
	appId: process.env.NEXT_PUBLIC_SSO_APP_NAME || 'dashboard',
	environment:
		process.env.NEXT_PUBLIC_SSO_ENV ||
		process.env.NEXT_PUBLIC_VERCEL_ENV ||
		'local',
	requireAdmin: true,
	defaultRedirect: '/dashboard',
	loginPath: '/login',
};

export function createGatiAdminClient() {
	return new GatiAdminClient({ issuerUrl: gatiAuthConfig.issuerUrl });
}
