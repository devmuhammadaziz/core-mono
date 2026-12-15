# Jayla Telegram bot (`@jaylakz_bot`)

Aiogram 3 bot for landlord registration, step-by-step listing creation, admin moderation, and channel publishing for [Jayla](https://jayla.kz).

## Prerequisites

- Python 3.11+
- Running `api-main` with the `/api/v1/bot/*` module and valid `SERVICE_TOKEN`
- BotFather bot token; bot added as **admin** to the public channel (post messages) and to the private admin group
- Optional: Redis for FSM storage (`REDIS_URL`)

## Environment (`apps/telegram-bot/.env`)

| Variable | Description |
|----------|-------------|
| `BOT_TOKEN` | Telegram bot token |
| `BOT_USERNAME` | Bot username without `@` (e.g. `jaylakz_bot`) |
| `API_BASE_URL` | api-main base URL (e.g. `http://localhost:8000`) |
| `SERVICE_TOKEN` | Shared secret for `X-Service-Token` |
| `ADMIN_CHAT_ID` | Private moderation group chat id |
| `PUBLIC_CHANNEL_ID` | Public channel chat id |
| `ADMIN_TELEGRAM_IDS` | Comma-separated Telegram user ids allowed to moderate |
| `CHANNEL_POST_LANG` | `ru` or `kk` for channel post HTML |
| `ALBUM_BUTTON_MODE` | `footer_link` or `extra_message` for album CTA |
| `DAILY_POST_LIMIT` | Max listings per user per UTC day (default 5) |
| `MAX_PENDING_PER_USER` | Max pending reviews per user (default 3) |
| `REDIS_URL` | Optional Redis URL for FSM |
| `HELP_CONTACT` | Optional support @username shown in Help |

Copy `.env.example` and fill real values.

## Install (optional — `python dev` also creates `.venv` on first run)

```bash
cd apps/telegram-bot
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## Run

From `apps/telegram-bot` — **one command**, no `source` / activate.
(macOS has no `python` — use `python3` or `./run`.)

```bash
./run
```

Same thing: `python3 dev` or `./dev`. Uses `.venv` automatically.

Production entrypoint: `python start.py` (same `bot.main`).

## Tests

```bash
cd apps/telegram-bot
.venv/bin/pytest
```

## Manual test flows

1. **Register** — `/start` → language → share phone → main menu; user appears in console Users.
2. **Post rent apartment** — main menu “Разместить объявление” → complete steps → preview → submit; admin group gets post + Confirm/Cancel.
3. **Moderate** — Confirm publishes to channel with “Разместить объявление” button; user gets notification.
4. **Deep link** — open `https://t.me/<BOT_USERNAME>?start=ch` after login → posting flow starts.
5. **My listings** — withdraw / repost from “Мои объявления”.
6. **Settings** — language, phone, profile.

## Architecture (high level)

- `bot/flows/steps.py` — declarative posting steps
- `bot/flows/engine.py` — FSM step handlers
- `bot/render/post.py` — HTML listing templates
- `bot/render/publish.py` — photo/album/text send helpers
- `bot/routers/*` — start, menu, posting, settings, my listings, moderation
- `bot/api_client.py` — HTTP client to api-main (no direct MongoDB), including heartbeat, events, jobs, runtime settings, broadcasts, and photo upload
- Background loops (MemoryStorage stays the default FSM): heartbeat every 30s, event flush every 10s, job claim every 3s
- Runtime cache (30s): maintenance replies only to `/start`, `postingEnabled` blocks new posts, blocked users get one notice
- After a listing is created, Telegram photos are re-encoded with Pillow and uploaded to `/api/v1/bot/listings/:id/photos`