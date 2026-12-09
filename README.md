# core-mono

Production-ready Turborepo monorepo for a Kazakhstan rental / listing platform.

| App | Path | Port | Stack |
|-----|------|------|-------|
| API | `apps/api-main` | **8000** | ElysiaJS + Bun + MongoDB |
| User Portal | `apps/user` | **3000** | Next.js App Router |
| Admin Console | `apps/console` | **4000** | Next.js App Router |
| Telegram Bot | `apps/telegram-bot` | — | Python + aiogram v3 |

Shared TypeScript DTOs live in `packages/shared-types`.

Each app has its own isolated `.env` + `.env.example`. There is **no** root `.env`.

---

## Prerequisites

- Node.js >= 20
- [pnpm](https://pnpm.io) (`npm i -g pnpm`)
- [Bun](https://bun.sh) (for `api-main`)
- Python 3.11+ (for `telegram-bot`)
- MongoDB running locally (or a remote URI in `apps/api-main/.env`)

---

## Install

```bash
pnpm install
```

Copy env examples if needed (scaffolded `.env` files already exist for local use):

```bash
cp apps/api-main/.env.example apps/api-main/.env
cp apps/user/.env.example apps/user/.env
cp apps/console/.env.example apps/console/.env
cp apps/telegram-bot/.env.example apps/telegram-bot/.env
# then put your real BOT_TOKEN into apps/telegram-bot/.env
```

Python bot deps:

```bash
cd apps/telegram-bot
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
```

---

## Run apps (dev)

### All TS apps via Turbo

```bash
pnpm dev
```

### Individually

```bash
# API (port 8000)
pnpm --filter @core/api-main dev
# or: cd apps/api-main && pnpm dev

# User portal (port 3000)
pnpm --filter @core/user dev
# or: cd apps/user && pnpm dev

# Admin console (port 4000)
pnpm --filter @core/console dev
# or: cd apps/console && pnpm dev

# Telegram bot
cd apps/telegram-bot
python3 dev
# or: python3 dev.py
```

Root shortcuts:

```bash
pnpm dev:api
pnpm dev:user
pnpm dev:console
```

---

## Production build & start

```bash
pnpm build

pnpm start:api      # bun run dist/index.js  (port 8000)
pnpm start:user     # next start -p 3000
pnpm start:console  # next start -p 4000
```

Telegram bot (VPS):

```bash
cd apps/telegram-bot
source .venv/bin/activate
python3 start.py
```

Or use PM2 (see `deploy/ecosystem.config.cjs`):

```bash
pm2 start deploy/ecosystem.config.cjs
```

Reverse proxy example: `deploy/Caddyfile.example`.

---

## Health check

```bash
curl http://localhost:8000/health
```

Expected shape:

```json
{
  "status": "ok",
  "database": "connected",
  "timestamp": "...",
  "uptime": 12.34
}
```

## Admin API and demo data

Admin routes live under `/api/v1/admin` and require an admin access token (username and password; there is no `ADMIN_API_KEY`). The user site reads `GET /api/v1/public/config` (banner and maintenance, cacheable for 60 seconds). The Telegram bot calls `/api/v1/bot/*` with `X-Service-Token`: runtime settings, job claim/complete/fail, listing photo upload, and broadcast delivery.

Seed realistic `isDemo` documents (users, listings, telemetry, metrics, health, audits, broadcasts). Production is refused. `--clear` deletes `isDemo` documents and leaves everything else.

```bash
pnpm --filter @core/api-main seed:demo -- --yes
pnpm --filter @core/api-main seed:demo -- --yes --clear
```
# jayla
