# Gati Dashboard MCP Server

Remote Streamable HTTP MCP server exposing all administrative capabilities of `@gati/dashboard`.

- **Endpoint**: `/api/mcp` (e.g. `https://admin.ezegatica.com/api/mcp` or `http://localhost:3000/api/mcp`)
- **Discovery (RFC 9728)**: `/.well-known/oauth-protected-resource`

## Authentication Architecture

The MCP server supports two Bearer authentication methods (`Authorization: Bearer <token>`), both strictly restricted to active admins:

### 1. Admin API Keys (`gati_ak_...`) — **Recommended for MCP clients**
- Access tokens (JWTs) expire every **15 minutes**, so pasting a raw JWT into an MCP config is inconvenient.
- Instead, generate a **long-lived Admin API Key** (`gati_ak_<id>.<secret>`) in **`/dashboard/api-keys`** (with optional expiration in days).
- You can revoke any key at any time with one click.
- On every request, `authenticateMcpAdmin` validates the key against `auth-2` (`/api/account/me`) to confirm the key is not revoked, not expired, and its owner is an active `admin`.

### 2. Gati SSO Admin Bearer JWT (OAuth 2.0 PKCE)
- Clients supporting OAuth 2.0 / RFC 9728 discovery (`/.well-known/oauth-protected-resource`) can authenticate via `https://sso.eze.net.ar` and refresh their 15-minute access token using `refresh_token`.

## Available Tools (51)

| Category | Tools |
| --- | --- |
| **Apps SSO** | `apps_list`, `apps_create`, `apps_update`, `apps_delete`, `apps_whitelist_list`, `apps_whitelist_add`, `apps_whitelist_remove`, `apps_groups_list`, `apps_groups_set` |
| **Users SSO** | `users_list`, `users_change_role`, `users_verify_email`, `users_unverify_email`, `users_set_disabled`, `users_disable_2fa`, `users_revoke_sessions`, `users_delete` |
| **Groups SSO** | `groups_list`, `groups_get`, `groups_create`, `groups_delete`, `groups_add_member`, `groups_remove_member` |
| **API Keys** | `api_keys_list`, `api_keys_create`, `api_keys_revoke` |
| **Stats SSO** | `stats_get` |
| **Emails (Mailer)** | `emails_list`, `emails_get`, `emails_retry`, `emails_templates_list`, `emails_template_set_mode`, `emails_send_test`, `emails_keys_list`, `emails_keys_create`, `emails_keys_revoke` |
| **QMP** | `qmp_config_get`, `qmp_config_update`, `qmp_push_subscribers_list`, `qmp_push_send` |
| **Ventas** | `ventas_list`, `ventas_get`, `ventas_create`, `ventas_update`, `ventas_delete`, `ventas_flush_cache` |
| **URLs** | `urls_list`, `urls_create`, `urls_delete` |
| **Images** | `images_list` (image upload runs strictly server-side via `uploadImagesAction`; Sirv token is never sent to clients) |
| **Bot Logs** | `logs_get` |

## Security Hardening

- Every tool validates URL schemes (`http:`/`https:` only), slugs, positive integer IDs/pages, and pagination bounds via `lib/security.ts` and `lib/pages-auth.ts`.
- `authenticateMcpAdmin` fails closed on non-JSON or non-2xx upstream responses from `auth-2` (`/api/account/me`).
- All dashboard SSR pages, layouts, Server Actions, and Pages API endpoints enforce `requireAdmin` / `requireAdminPagesApi` independently of middleware.

## Client Configuration Example

```json
{
  "mcpServers": {
    "gati-dashboard": {
      "url": "https://admin.ezegatica.com/api/mcp",
      "headers": {
        "Authorization": "Bearer gati_ak_your_key_here"
      }
    }
  }
}
```

## Maintenance Rule

Every new endpoint, Server Action, or admin capability added to `d:\Git\dashboard` **must** also be exposed as an admin-protected tool in `d:\Git\dashboard\lib\mcp\server.ts` and documented here. See the `dashboard-mcp-sync` skill.
