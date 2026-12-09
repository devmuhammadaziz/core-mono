# api-main

Bun + Elysia API for Jayla. Admin access is a username and password. There is no `ADMIN_API_KEY`.

## First admin login

On startup, if no admin exists and either `NODE_ENV` is not `production` or `ALLOW_DEFAULT_ADMIN=true`, the API creates:

- username: `admin`
- password: `demo1234`
- `mustChangePassword: true`

The first session must change that password. Until then, admin routes other than me, profile, change-password, and logout return `403 PASSWORD_CHANGE_REQUIRED`. In production, set `ALLOW_DEFAULT_ADMIN=true` only for that first start, sign in, change the password, then set it back to `false`.

## Demo data

Refuses `NODE_ENV=production` and refuses to run without `--yes`. `--clear` deletes only documents tagged `isDemo`.

```bash
pnpm --filter @core/api-main seed:demo -- --yes
pnpm --filter @core/api-main seed:demo -- --yes --clear
```

## curl

Health:

```bash
curl -s http://localhost:8000/health
```

Admin login. The JSON body includes `accessToken`. The same token is also set as an httpOnly cookie. Send it as `Authorization: Bearer <accessToken>` on `/api/v1/admin/*`.

```bash
curl -s -X POST http://localhost:8000/api/v1/admin/auth/login \
  -H 'content-type: application/json' \
  -d '{"username":"admin","password":"demo1234"}'
```

Telemetry. `Origin` must match `USER_WEB_URL`. The body is at most 8 KB. Bots and `DNT: 1` are ignored.

```bash
curl -s -X POST http://localhost:8000/api/v1/telemetry/collect \
  -H 'content-type: application/json' \
  -H 'origin: http://localhost:3000' \
  -d '{"events":[{"type":"pageview","path":"/ru","locale":"ru","device":"desktop"}]}'
```

Public site config used by the user-site banner (`banner.level` is `info`, `warning`, or `critical`; `banner.text` is `ru` / `kk` / `en`). Cached for 60 seconds.

```bash
curl -s http://localhost:8000/api/v1/public/config
```

User-site probe the health poller calls:

```bash
curl -s http://localhost:3000/api/health
```
