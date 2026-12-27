import { get } from '@vercel/edge-config';
import { GatiAuthClient, type GatiUser } from '@gati/auth';
import prisma from '@lib/prisma';
import { createGatiAdminClient, gatiAuthConfig } from '@/lib/auth';
import { createApiKey, listApiKeys, revokeApiKey } from '@/lib/auth-apikeys';
import { getAuthStats, type StatsRange } from '@/lib/auth-stats';
import {
  addUserToGroup,
  createUserGroup,
  deleteUserGroup,
  getUserGroup,
  listAppGroups,
  listUserGroups,
  removeUserFromGroup,
  setAppGroups,
} from '@/lib/auth-groups';
import { getShortenerURL } from '@/lib/urls';
import {
  getQmpEdgeConfigAdmin,
  patchQmpEdgeConfig,
} from '@/lib/qmp-edge-config';
import {
  listQmpPushSubscribers,
  sendQmpPushToUser,
  type QmpPushTarget,
} from '@/lib/qmp-push';
import {
  createMailerApiKey,
  getEmailLog,
  listEmailLogs,
  listEmailTemplates,
  listMailerApiKeys,
  retryEmailLog,
  revokeMailerApiKey,
  sendTestEmail,
  setEmailTemplateOverride,
  type EmailModeOverride,
  type MailerKeyEnvironment,
} from '@/lib/mailer';
import { fetchImages, fetchToken } from '@/app/dashboard/images/api';
import { pickItemFields } from '@/lib/pages-auth';
import { assertHttpUrl, assertSafeSlug, parsePositiveInt } from '@/lib/security';

const MCP_PROTOCOL_VERSION = '2025-03-26';

function validateAppUrls(args: Record<string, unknown>): void {
  if (typeof args.redirectUrl === 'string' && args.redirectUrl.trim()) {
    assertHttpUrl(args.redirectUrl, 'redirectUrl');
  }
  if (typeof args.appUrl === 'string' && args.appUrl.trim()) {
    assertHttpUrl(args.appUrl, 'appUrl');
  }
  if (typeof args.logoUrl === 'string' && args.logoUrl.trim()) {
    assertHttpUrl(args.logoUrl, 'logoUrl');
  }
  if (Array.isArray(args.allowedRedirectUrls)) {
    for (const entry of args.allowedRedirectUrls) {
      if (typeof entry === 'string' && entry.trim()) {
        assertHttpUrl(entry, 'allowedRedirectUrls');
      }
    }
  }
  if (Array.isArray(args.environments)) {
    for (const env of args.environments) {
      if (env && typeof env === 'object') {
        const rec = env as Record<string, unknown>;
        if (typeof rec.redirectUrl === 'string' && rec.redirectUrl.trim()) {
          assertHttpUrl(rec.redirectUrl, 'environment.redirectUrl');
        }
        if (typeof rec.appUrl === 'string' && rec.appUrl.trim()) {
          assertHttpUrl(rec.appUrl, 'environment.appUrl');
        }
        if (typeof rec.loginUrl === 'string' && rec.loginUrl.trim()) {
          assertHttpUrl(rec.loginUrl, 'environment.loginUrl');
        }
      }
    }
  }
}

interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  handler: (args: Record<string, unknown>, token: string) => Promise<unknown>;
}

function getVentasURL(): string {
  switch (process.env.NEXT_PUBLIC_VERCEL_ENV) {
    case 'development':
    case 'preview':
      return 'https://ventas.preview.ezegatica.com';
    case 'production':
      return 'https://ventas.ezegatica.com';
    default:
      return 'http://localhost:3000';
  }
}

async function revalidateVentas(path?: string) {
  const secret = await get('secret');
  const secretValue = typeof secret === 'string' ? secret.trim() : '';
  if (!secretValue) {
    return { ok: false, status: 0 };
  }
  const url = getVentasURL();
  const target = new URL(`${url}/api/revalidate`);
  target.searchParams.set('secret', secretValue);
  if (path) {
    const safeSlug = assertSafeSlug(path, 'slug');
    target.searchParams.set('path', `/p/${safeSlug}`);
  }
  const res = await fetch(target.toString(), { method: 'POST', cache: 'no-store' });
  return { ok: res.ok, status: res.status };
}

function extractTokenFromRequest(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  const cookieHeader = request.headers.get('cookie') || '';
  const prefix = gatiAuthConfig.cookiePrefix || 'gati';
  const targetName = `${prefix}_access=`;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(targetName)) {
      return decodeURIComponent(trimmed.slice(targetName.length));
    }
  }
  return null;
}

export async function authenticateMcpAdmin(
  request: Request
): Promise<{ token: string; user: GatiUser } | { status: 401 | 403; error: string }> {
  const token = extractTokenFromRequest(request);
  if (!token) {
    return { status: 401, error: 'Missing Bearer access token' };
  }

  if (!token.startsWith('gati_ak_')) {
    const client = new GatiAuthClient(gatiAuthConfig);
    const verified = await client.verifyAccessToken(token, { requireAdmin: true });
    if (!verified.valid || !verified.user) {
      return { status: 401, error: 'Invalid or non-admin access token' };
    }
  }

  // Live check against auth-2 D1 to reject revoked/disabled/demoted admins and verify API keys
  const meRes = await fetch(`${gatiAuthConfig.issuerUrl.replace(/\/+$/, '')}/api/account/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!meRes.ok) {
    return { status: 401, error: 'Session revoked or expired' };
  }
  const liveUser = (await meRes.json().catch(() => null)) as
    | (GatiUser & { isDisabled?: boolean })
    | null;
  if (!liveUser || liveUser.isDisabled || liveUser.role !== 'admin') {
    return { status: 403, error: 'Admin access required' };
  }

  return { token, user: liveUser };
}

const TOOLS: McpToolDef[] = [
  // --- Apps SSO ---
  {
    name: 'apps_list',
    description: 'List all SSO applications configured in Gati Auth.',
    inputSchema: { type: 'object', properties: {} },
    handler: async (_args, token) => createGatiAdminClient().listApps(token),
  },
  {
    name: 'apps_create',
    description: 'Create a new SSO application in Gati Auth.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Lowercase app slug (e.g. my-app)' },
        title: { type: 'string' },
        redirectUrl: { type: 'string' },
        appUrl: { type: 'string' },
        allowedRedirectUrls: { type: 'array', items: { type: 'string' } },
        backgroundColor: { type: 'string', description: 'Hex color e.g. #111827' },
        logoUrl: { type: 'string' },
        adminOnly: { type: 'boolean' },
        whitelistOnly: { type: 'boolean' },
        isActive: { type: 'boolean' },
        environments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              redirectUrl: { type: 'string' },
              appUrl: { type: 'string' },
              isDefault: { type: 'boolean' },
              whitelistOnly: { type: 'boolean' },
            },
            required: ['name', 'redirectUrl'],
          },
        },
      },
      required: ['id', 'title', 'redirectUrl'],
    },
    handler: async (args, token) => {
      validateAppUrls(args);
      return createGatiAdminClient().createApp(
        token,
        args as unknown as Parameters<ReturnType<typeof createGatiAdminClient>['createApp']>[1]
      );
    },
  },
  {
    name: 'apps_update',
    description: 'Update an existing SSO application, including theming, environments, adminOnly, or whitelistOnly.',
    inputSchema: {
      type: 'object',
      properties: {
        appId: { type: 'string' },
        title: { type: 'string' },
        redirectUrl: { type: 'string' },
        appUrl: { type: 'string' },
        allowedRedirectUrls: { type: 'array', items: { type: 'string' } },
        backgroundColor: { type: 'string' },
        logoUrl: { type: 'string' },
        adminOnly: { type: 'boolean' },
        whitelistOnly: { type: 'boolean' },
        isActive: { type: 'boolean' },
        environments: { type: 'array', items: { type: 'object' } },
      },
      required: ['appId'],
    },
    handler: async (args, token) => {
      const { appId, ...rest } = args;
      validateAppUrls(rest);
      return createGatiAdminClient().updateApp(token, String(appId), rest);
    },
  },
  {
    name: 'apps_delete',
    description: 'Delete an SSO application by ID (dashboard is protected).',
    inputSchema: {
      type: 'object',
      properties: { appId: { type: 'string' } },
      required: ['appId'],
    },
    handler: async (args, token) => createGatiAdminClient().deleteApp(token, String(args.appId)),
  },
  {
    name: 'apps_whitelist_list',
    description: 'List individual emails in an app whitelist.',
    inputSchema: {
      type: 'object',
      properties: { appId: { type: 'string' } },
      required: ['appId'],
    },
    handler: async (args, token) =>
      createGatiAdminClient().listAppWhitelist(token, String(args.appId)),
  },
  {
    name: 'apps_whitelist_add',
    description: 'Add one or more emails to an app whitelist.',
    inputSchema: {
      type: 'object',
      properties: {
        appId: { type: 'string' },
        emails: { type: 'array', items: { type: 'string' } },
      },
      required: ['appId', 'emails'],
    },
    handler: async (args, token) =>
      createGatiAdminClient().addAppWhitelist(
        token,
        String(args.appId),
        (args.emails as string[]).map(String)
      ),
  },
  {
    name: 'apps_whitelist_remove',
    description: 'Remove an email from an app whitelist.',
    inputSchema: {
      type: 'object',
      properties: {
        appId: { type: 'string' },
        email: { type: 'string' },
      },
      required: ['appId', 'email'],
    },
    handler: async (args, token) =>
      createGatiAdminClient().removeAppWhitelist(token, String(args.appId), String(args.email)),
  },
  {
    name: 'apps_groups_list',
    description: 'List userGroups assigned to an app or specific environment (envName defaults to *).',
    inputSchema: {
      type: 'object',
      properties: {
        appId: { type: 'string' },
        envName: { type: 'string', description: 'Environment name or * for whole app' },
      },
      required: ['appId'],
    },
    handler: async (args, token) =>
      listAppGroups(token, String(args.appId), args.envName ? String(args.envName) : '*'),
  },
  {
    name: 'apps_groups_set',
    description: 'Replace the userGroups allowed for an app or specific environment.',
    inputSchema: {
      type: 'object',
      properties: {
        appId: { type: 'string' },
        groupIds: { type: 'array', items: { type: 'string' } },
        envName: { type: 'string', description: 'Environment name or * for whole app' },
      },
      required: ['appId', 'groupIds'],
    },
    handler: async (args, token) =>
      setAppGroups(
        token,
        String(args.appId),
        (args.groupIds as string[]).map(String),
        args.envName ? String(args.envName) : '*'
      ),
  },

  // --- Users SSO ---
  {
    name: 'users_list',
    description: 'List all SSO users with roles, verification, 2FA, passkeys, and active sessions.',
    inputSchema: { type: 'object', properties: {} },
    handler: async (_args, token) => createGatiAdminClient().listUsers(token),
  },
  {
    name: 'users_change_role',
    description: 'Change a user role to admin or user.',
    inputSchema: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        role: { type: 'string', enum: ['admin', 'user'] },
      },
      required: ['userId', 'role'],
    },
    handler: async (args, token) =>
      createGatiAdminClient().changeUserRole(
        token,
        String(args.userId),
        args.role as 'admin' | 'user'
      ),
  },
  {
    name: 'users_verify_email',
    description: 'Mark a user email as verified.',
    inputSchema: {
      type: 'object',
      properties: { userId: { type: 'string' } },
      required: ['userId'],
    },
    handler: async (args, token) => createGatiAdminClient().verifyUser(token, String(args.userId)),
  },
  {
    name: 'users_unverify_email',
    description: 'Mark a user email as unverified.',
    inputSchema: {
      type: 'object',
      properties: { userId: { type: 'string' } },
      required: ['userId'],
    },
    handler: async (args, token) => createGatiAdminClient().unverifyUser(token, String(args.userId)),
  },
  {
    name: 'users_set_disabled',
    description: 'Enable or disable a user account.',
    inputSchema: {
      type: 'object',
      properties: {
        userId: { type: 'string' },
        disabled: { type: 'boolean' },
      },
      required: ['userId', 'disabled'],
    },
    handler: async (args, token) =>
      createGatiAdminClient().setUserDisabled(token, String(args.userId), Boolean(args.disabled)),
  },
  {
    name: 'users_disable_2fa',
    description: 'Disable TOTP 2FA for a user (recovery).',
    inputSchema: {
      type: 'object',
      properties: { userId: { type: 'string' } },
      required: ['userId'],
    },
    handler: async (args, token) => createGatiAdminClient().disableUser2FA(token, String(args.userId)),
  },
  {
    name: 'users_revoke_sessions',
    description: 'Revoke all active sessions for a user.',
    inputSchema: {
      type: 'object',
      properties: { userId: { type: 'string' } },
      required: ['userId'],
    },
    handler: async (args, token) =>
      createGatiAdminClient().revokeUserSessions(token, String(args.userId)),
  },
  {
    name: 'users_delete',
    description: 'Permanently delete a user account.',
    inputSchema: {
      type: 'object',
      properties: { userId: { type: 'string' } },
      required: ['userId'],
    },
    handler: async (args, token) => createGatiAdminClient().deleteUser(token, String(args.userId)),
  },

  // --- User Groups SSO ---
  {
    name: 'groups_list',
    description: 'List all userGroups and their member counts.',
    inputSchema: { type: 'object', properties: {} },
    handler: async (_args, token) => listUserGroups(token),
  },
  {
    name: 'groups_get',
    description: 'Get details and members of a specific userGroup.',
    inputSchema: {
      type: 'object',
      properties: { groupId: { type: 'string' } },
      required: ['groupId'],
    },
    handler: async (args, token) => getUserGroup(token, String(args.groupId)),
  },
  {
    name: 'groups_create',
    description: 'Create a new userGroup.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
      },
      required: ['name'],
    },
    handler: async (args, token) =>
      createUserGroup(token, {
        name: String(args.name),
        description: args.description ? String(args.description) : null,
      }),
  },
  {
    name: 'groups_delete',
    description: 'Delete a userGroup by ID.',
    inputSchema: {
      type: 'object',
      properties: { groupId: { type: 'string' } },
      required: ['groupId'],
    },
    handler: async (args, token) => {
      await deleteUserGroup(token, String(args.groupId));
      return { deleted: true, groupId: String(args.groupId) };
    },
  },
  {
    name: 'groups_add_member',
    description: 'Add a user to a userGroup by userId or email.',
    inputSchema: {
      type: 'object',
      properties: {
        groupId: { type: 'string' },
        userId: { type: 'string' },
        email: { type: 'string' },
      },
      required: ['groupId'],
    },
    handler: async (args, token) =>
      addUserToGroup(token, String(args.groupId), {
        userId: args.userId ? String(args.userId) : undefined,
        email: args.email ? String(args.email) : undefined,
      }),
  },
  {
    name: 'groups_remove_member',
    description: 'Remove a user from a userGroup.',
    inputSchema: {
      type: 'object',
      properties: {
        groupId: { type: 'string' },
        userId: { type: 'string' },
      },
      required: ['groupId', 'userId'],
    },
    handler: async (args, token) =>
      removeUserFromGroup(token, String(args.groupId), String(args.userId)),
  },

  // --- Ventas (Prisma) ---
  {
    name: 'ventas_list',
    description: 'List all items in the Ventas store.',
    inputSchema: { type: 'object', properties: {} },
    handler: async () => prisma.item.findMany({ orderBy: { id: 'desc' }, take: 500 }),
  },
  {
    name: 'ventas_get',
    description: 'Get a single Ventas item by numeric ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'number' } },
      required: ['id'],
    },
    handler: async (args) => {
      const id = parsePositiveInt(args.id);
      if (id === null) throw new Error('id must be a positive integer');
      return prisma.item.findUnique({ where: { id } });
    },
  },
  {
    name: 'ventas_create',
    description: 'Create a new Ventas item and revalidate its store page.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        nombre: { type: 'string' },
        descripcion: { type: 'string' },
        short_descripcion: { type: 'string' },
        precio: { type: 'number' },
        vendido: { type: 'boolean' },
        imagen: { type: 'array', items: { type: 'string' } },
      },
      required: ['slug', 'nombre', 'descripcion', 'short_descripcion', 'precio'],
    },
    handler: async (args) => {
      const data = pickItemFields(
        { ...args, imagen: args.imagen ?? [] },
        false
      ) as {
        slug: string;
        nombre: string;
        descripcion: string;
        short_descripcion: string;
        precio: number;
        vendido?: boolean;
        imagen?: string[];
      };
      const item = await prisma.item.create({
        data: {
          ...data,
          vendido: data.vendido ?? false,
          imagen: data.imagen ?? [],
        },
      });
      await revalidateVentas(item.slug).catch(() => undefined);
      return item;
    },
  },
  {
    name: 'ventas_update',
    description: 'Update an existing Ventas item by ID and revalidate its store page.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'number' },
        slug: { type: 'string' },
        nombre: { type: 'string' },
        descripcion: { type: 'string' },
        short_descripcion: { type: 'string' },
        precio: { type: 'number' },
        vendido: { type: 'boolean' },
        imagen: { type: 'array', items: { type: 'string' } },
      },
      required: ['id'],
    },
    handler: async (args) => {
      const id = parsePositiveInt(args.id);
      if (id === null) throw new Error('id must be a positive integer');
      const data = pickItemFields(args, true);

      const item = await prisma.item.update({
        where: { id },
        data,
      });
      await revalidateVentas(item.slug).catch(() => undefined);
      return item;
    },
  },
  {
    name: 'ventas_delete',
    description: 'Delete a Ventas item by ID and revalidate its store page.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'number' } },
      required: ['id'],
    },
    handler: async (args) => {
      const id = parsePositiveInt(args.id);
      if (id === null) throw new Error('id must be a positive integer');
      const item = await prisma.item.delete({ where: { id } });
      await revalidateVentas(item.slug).catch(() => undefined);
      return item;
    },
  },
  {
    name: 'ventas_flush_cache',
    description: 'Revalidate the Ventas storefront root cache.',
    inputSchema: { type: 'object', properties: {} },
    handler: async () => revalidateVentas(),
  },

  // --- Emails (Mailer via auth-2) ---
  {
    name: 'emails_list',
    description:
      'List audited emails from the internal mailer worker (via auth-2) with optional filters and 7-day metrics.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number' },
        offset: { type: 'number' },
        status: { type: 'string', enum: ['sent', 'failed', 'intercepted', 'redirected'] },
        sourceApp: { type: 'string' },
        templateId: { type: 'string' },
        search: { type: 'string' },
        onlyIssues: { type: 'boolean' },
      },
    },
    handler: async (args, token) =>
      listEmailLogs(token, {
        limit:
          args.limit !== undefined
            ? (parsePositiveInt(args.limit, { max: 100 }) ?? 25)
            : undefined,
        offset:
          args.offset !== undefined && Number.isFinite(Number(args.offset))
            ? Math.max(0, Math.floor(Number(args.offset)))
            : undefined,
        status: typeof args.status === 'string' ? args.status : undefined,
        sourceApp: typeof args.sourceApp === 'string' ? args.sourceApp : undefined,
        templateId: typeof args.templateId === 'string' ? args.templateId : undefined,
        search: typeof args.search === 'string' ? args.search : undefined,
        onlyIssues: Boolean(args.onlyIssues),
      }),
  },
  {
    name: 'emails_get',
    description: 'Get full detail of an audited email log including HTML body and optional live Resend status.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        includeResendStatus: { type: 'boolean' },
      },
      required: ['id'],
    },
    handler: async (args, token) =>
      getEmailLog(token, String(args.id), args.includeResendStatus !== false),
  },
  {
    name: 'emails_retry',
    description: 'Retry sending a failed or intercepted non-sensitive email log.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        forceSend: { type: 'boolean' },
      },
      required: ['id'],
    },
    handler: async (args, token) =>
      retryEmailLog(token, String(args.id), Boolean(args.forceSend)),
  },
  {
    name: 'emails_templates_list',
    description: 'List registered mailer templates, default senders, sample variants, and active D1 overrides.',
    inputSchema: { type: 'object', properties: {} },
    handler: async (_args, token) => listEmailTemplates(token),
  },
  {
    name: 'emails_template_set_mode',
    description: 'Set a live mode override for a mailer template (default, sink, redirect, disabled).',
    inputSchema: {
      type: 'object',
      properties: {
        templateId: { type: 'string' },
        modeOverride: { type: 'string', enum: ['default', 'sink', 'redirect', 'disabled'] },
      },
      required: ['templateId', 'modeOverride'],
    },
    handler: async (args, token) =>
      setEmailTemplateOverride(
        token,
        String(args.templateId),
        String(args.modeOverride) as EmailModeOverride
      ),
  },
  {
    name: 'emails_send_test',
    description: 'Render and send (or sink) a test email using a registered template and sample variant.',
    inputSchema: {
      type: 'object',
      properties: {
        templateId: { type: 'string' },
        variant: { type: 'string' },
        to: { type: 'string' },
        mode: { type: 'string', enum: ['sink', 'send'] },
      },
      required: ['templateId', 'to'],
    },
    handler: async (args, token) =>
      sendTestEmail(token, {
        templateId: String(args.templateId),
        variant: typeof args.variant === 'string' ? args.variant : undefined,
        to: String(args.to),
        mode: args.mode === 'send' ? 'send' : 'sink',
      }),
  },
  {
    name: 'emails_keys_list',
    description:
      'List all scoped Tuco mailer API keys (metadata only; never returns hashes or raw secrets).',
    inputSchema: { type: 'object', properties: {} },
    handler: async (_args, token) => ({ keys: await listMailerApiKeys(token) }),
  },
  {
    name: 'emails_keys_create',
    description:
      'Create an immutable, scoped Tuco mailer API key using a client-side SHA-256 hash. IMPORTANT: generate the secret locally, compute keyHash = SHA-256(secret) as 64 lowercase hex chars, and NEVER send the raw secret to the server.',
    inputSchema: {
      type: 'object',
      properties: {
        id: {
          type: 'string',
          description: '16 lowercase hex chars identifying the key.',
        },
        keyPrefix: {
          type: 'string',
          description: 'Display prefix, e.g. tuco_mk_<id>...',
        },
        keyHash: {
          type: 'string',
          description:
            '64 lowercase hex chars: SHA-256 digest of the raw secret computed client-side. Never send the raw secret.',
        },
        name: { type: 'string', description: 'Human-readable key name.' },
        sourceApp: { type: 'string', description: 'Lowercase app slug (e.g. gastos).' },
        allowedTemplates: {
          type: 'array',
          items: { type: 'string' },
          description: 'Non-empty immutable list of allowed template IDs.',
        },
        allowedSenders: {
          type: 'array',
          items: { type: 'string' },
          description: 'Non-empty immutable list of allowed sender IDs.',
        },
        allowedEnvironments: {
          type: 'array',
          items: { type: 'string', enum: ['production', 'preview', 'development'] },
          description: 'Non-empty immutable subset of production, preview, development.',
        },
        expiresInDays: {
          type: 'number',
          description: 'Optional expiration in days from creation.',
        },
      },
      required: [
        'id',
        'keyPrefix',
        'keyHash',
        'name',
        'sourceApp',
        'allowedTemplates',
        'allowedSenders',
        'allowedEnvironments',
      ],
    },
    handler: async (args, token) => {
      const id = String(args.id ?? '').trim();
      const keyHash = String(args.keyHash ?? '').trim();
      if (!/^[a-f0-9]{16}$/.test(id)) {
        throw new Error('id must be 16 lowercase hex characters');
      }
      if (!/^[a-f0-9]{64}$/.test(keyHash)) {
        throw new Error('keyHash must be 64 lowercase hex characters (SHA-256 of secret)');
      }
      const allowedTemplates = Array.isArray(args.allowedTemplates)
        ? args.allowedTemplates.map(String).filter(Boolean)
        : [];
      const allowedSenders = Array.isArray(args.allowedSenders)
        ? args.allowedSenders.map(String).filter(Boolean)
        : [];
      const validEnvs: MailerKeyEnvironment[] = ['production', 'preview', 'development'];
      const allowedEnvironments = Array.isArray(args.allowedEnvironments)
        ? args.allowedEnvironments
            .map(String)
            .filter((e): e is MailerKeyEnvironment =>
              validEnvs.includes(e as MailerKeyEnvironment)
            )
        : [];
      if (allowedTemplates.length === 0) {
        throw new Error('allowedTemplates must be a non-empty array');
      }
      if (allowedSenders.length === 0) {
        throw new Error('allowedSenders must be a non-empty array');
      }
      if (allowedEnvironments.length === 0) {
        throw new Error('allowedEnvironments must contain at least one valid environment');
      }
      return createMailerApiKey(token, {
        id,
        keyPrefix: String(args.keyPrefix ?? '').trim(),
        keyHash,
        name: String(args.name ?? '').trim(),
        sourceApp: String(args.sourceApp ?? '').trim(),
        allowedTemplates,
        allowedSenders,
        allowedEnvironments,
        expiresInDays:
          args.expiresInDays !== undefined && args.expiresInDays !== null
            ? Number(args.expiresInDays)
            : undefined,
      });
    },
  },
  {
    name: 'emails_keys_revoke',
    description: 'Revoke a scoped Tuco mailer API key by ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
    handler: async (args, token) => revokeMailerApiKey(token, String(args.id)),
  },

  // --- URL Shortener ---
  {
    name: 'urls_list',
    description: 'List all shortened URLs.',
    inputSchema: { type: 'object', properties: {} },
    handler: async (_args, token) => {
      const res = await fetch(`${getShortenerURL()}/api/url`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Failed to list URLs (${res.status})`);
      return res.json();
    },
  },
  {
    name: 'urls_create',
    description: 'Create a shortened URL.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string' },
        url: { type: 'string' },
      },
      required: ['slug', 'url'],
    },
    handler: async (args, token) => {
      const slug = assertSafeSlug(args.slug, 'slug');
      const url = assertHttpUrl(args.url, 'url');
      const res = await fetch(`${getShortenerURL()}/api/url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ slug, url }),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Failed to create URL (${res.status})`);
      return res.json().catch(() => ({ ok: true }));
    },
  },
  {
    name: 'urls_delete',
    description: 'Delete a shortened URL by slug.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string' } },
      required: ['slug'],
    },
    handler: async (args, token) => {
      const slug = assertSafeSlug(args.slug, 'slug');
      const res = await fetch(`${getShortenerURL()}/api/url/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Failed to delete URL (${res.status})`);
      return res.json().catch(() => ({ deleted: true }));
    },
  },

  // --- Images (Sirv) ---
  {
    name: 'images_list',
    description: 'List images stored in Sirv (/img).',
    inputSchema: { type: 'object', properties: {} },
    handler: async () => {
      const { token } = await fetchToken();
      return fetchImages(token);
    },
  },

  // --- API Keys ---
  {
    name: 'api_keys_list',
    description: 'List all admin API keys for MCP and agentic access.',
    inputSchema: { type: 'object', properties: {} },
    handler: async (_args, token) => listApiKeys(token),
  },
  {
    name: 'api_keys_create',
    description: 'Create a new admin API key (full secret returned once).',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        expiresInDays: { type: 'number' },
      },
      required: ['name'],
    },
    handler: async (args, token) =>
      createApiKey(token, {
        name: String(args.name),
        expiresInDays: args.expiresInDays ? Number(args.expiresInDays) : null,
      }),
  },
  {
    name: 'api_keys_revoke',
    description: 'Revoke an admin API key by ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
    handler: async (args, token) => {
      await revokeApiKey(token, String(args.id));
      return { revoked: true, id: String(args.id) };
    },
  },

  // --- Bot Logs ---
  {
    name: 'logs_get',
    description: 'Fetch Gati-Bot output or error logs.',
    inputSchema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['output', 'errors'] },
        page: { type: 'number' },
      },
      required: ['type'],
    },
    handler: async (args) => {
      const logType = args.type === 'errors' ? 'errors' : 'output';
      const page = parsePositiveInt(args.page, { max: 10000 }) ?? 1;
      const res = await fetch(`https://api-bot.eze.net.ar/${logType}?page=${page}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`Failed to fetch logs (${res.status})`);
      return res.json();
    },
  },

  // --- Analytics / Stats SSO ---
  {
    name: 'stats_get',
    description:
      'Fetch admin-only Gati Auth analytics: total users, DAU/MAU, daily/monthly time series, per-app usage, active sessions, and auth method adoption.',
    inputSchema: {
      type: 'object',
      properties: {
        range: {
          type: 'string',
          enum: ['7d', '30d', '90d', '12m'],
          description: 'Range for daily time series and per-app event counts (defaults to 30d).',
        },
      },
    },
    handler: async (args, token) => {
      const range: StatsRange =
        args.range === '7d' || args.range === '90d' || args.range === '12m'
          ? args.range
          : '30d';
      return getAuthStats(token, range);
    },
  },

  // --- QMP (Edge Config) ---
  {
    name: 'qmp_config_get',
    description:
      'Read ¿Qué me pongo? runtime settings and feature kill switches from Vercel Edge Config (aviso_qmp, read_only_mode, maintenance_message, rate_limit_minutes, trips_enabled, push_enabled, public_api_enabled).',
    inputSchema: { type: 'object', properties: {} },
    handler: async () => getQmpEdgeConfigAdmin(),
  },
  {
    name: 'qmp_config_update',
    description:
      'Update one or more ¿Qué me pongo? settings or feature kill switches in Vercel Edge Config (requires VERCEL_API_TOKEN).',
    inputSchema: {
      type: 'object',
      properties: {
        aviso_qmp: { type: 'string', description: 'Floating announcement banner text (empty to hide).' },
        read_only_mode: { type: 'boolean', description: 'When true, blocks all write actions in QMP.' },
        maintenance_message: { type: 'string', description: 'Message shown when read_only_mode is active.' },
        rate_limit_minutes: { type: 'number', description: 'Minimum minutes between outfit logs (1-1440).' },
        trips_enabled: { type: 'boolean', description: 'Kill switch for Trips feature.' },
        push_enabled: { type: 'boolean', description: 'Kill switch for Web Push morning notifications.' },
        public_api_enabled: { type: 'boolean', description: 'Kill switch for /api/v1/today personal API.' },
      },
    },
    handler: async (args) => {
      const updates: {
        aviso_qmp?: string;
        read_only_mode?: boolean;
        maintenance_message?: string;
        rate_limit_minutes?: number;
        trips_enabled?: boolean;
        push_enabled?: boolean;
        public_api_enabled?: boolean;
      } = {};
      if (typeof args.aviso_qmp === 'string') updates.aviso_qmp = args.aviso_qmp;
      if (typeof args.read_only_mode === 'boolean') updates.read_only_mode = args.read_only_mode;
      if (typeof args.maintenance_message === 'string')
        updates.maintenance_message = args.maintenance_message;
      if (args.rate_limit_minutes !== undefined)
        updates.rate_limit_minutes = Number(args.rate_limit_minutes);
      if (typeof args.trips_enabled === 'boolean') updates.trips_enabled = args.trips_enabled;
      if (typeof args.push_enabled === 'boolean') updates.push_enabled = args.push_enabled;
      if (typeof args.public_api_enabled === 'boolean')
        updates.public_api_enabled = args.public_api_enabled;
      return patchQmpEdgeConfig(updates);
    },
  },
  {
    name: 'qmp_push_subscribers_list',
    description:
      'List ¿Qué me pongo? users with Web Push notifications enabled via the qmp Cloudflare Worker (skyler.eze.net.ar).',
    inputSchema: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          enum: ['prod', 'preview'],
          description: 'Target QMP environment (defaults to prod).',
        },
      },
    },
    handler: async (args, token) => {
      const target: QmpPushTarget = args.target === 'preview' ? 'preview' : 'prod';
      return { subscribers: await listQmpPushSubscribers(token, target) };
    },
  },
  {
    name: 'qmp_push_send',
    description:
      'Trigger an immediate Web Push notification to a specific subscribed ¿Qué me pongo? user via the qmp Cloudflare Worker (admin-only). If title/body are omitted, sends the user’s real daily outfit recommendation.',
    inputSchema: {
      type: 'object',
      required: ['userId'],
      properties: {
        userId: { type: 'string', description: 'Target user ID with push notifications enabled.' },
        title: { type: 'string', description: 'Optional custom notification title.' },
        body: { type: 'string', description: 'Optional custom notification body.' },
        target: {
          type: 'string',
          enum: ['prod', 'preview'],
          description: 'Target QMP environment (defaults to prod).',
        },
      },
    },
    handler: async (args, token) => {
      const userId = typeof args.userId === 'string' ? args.userId.trim() : '';
      if (!userId) throw new Error('userId is required');
      const target: QmpPushTarget = args.target === 'preview' ? 'preview' : 'prod';
      return sendQmpPushToUser(token, {
        userId,
        title: typeof args.title === 'string' ? args.title : undefined,
        body: typeof args.body === 'string' ? args.body : undefined,
        target,
      });
    },
  },
];

export async function handleMcpJsonRpc(
  payload: unknown,
  token: string
): Promise<{ status: number; body: unknown }> {
  if (!payload || typeof payload !== 'object') {
    return {
      status: 400,
      body: { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } },
    };
  }

  const req = payload as {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
  };
  const id = req.id ?? null;

  if (req.method === 'notifications/initialized') {
    return { status: 202, body: null };
  }

  if (req.method === 'initialize') {
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'gati-dashboard-mcp',
            version: '1.0.0',
          },
        },
      },
    };
  }

  if (req.method === 'ping') {
    return { status: 200, body: { jsonrpc: '2.0', id, result: {} } };
  }

  if (req.method === 'tools/list') {
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: {
          tools: TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
        },
      },
    };
  }

  if (req.method === 'tools/call') {
    const toolName = typeof req.params?.name === 'string' ? req.params.name : '';
    const toolArgs =
      req.params?.arguments && typeof req.params.arguments === 'object'
        ? (req.params.arguments as Record<string, unknown>)
        : {};
    const tool = TOOLS.find((t) => t.name === toolName);
    if (!tool) {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` },
        },
      };
    }

    try {
      const result = await tool.handler(toolArgs, token);
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          },
        },
      };
    } catch (err) {
      return {
        status: 200,
        body: {
          jsonrpc: '2.0',
          id,
          result: {
            isError: true,
            content: [
              {
                type: 'text',
                text: err instanceof Error ? err.message : 'Tool execution failed',
              },
            ],
          },
        },
      };
    }
  }

  return {
    status: 200,
    body: {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${req.method || 'unknown'}` },
    },
  };
}
