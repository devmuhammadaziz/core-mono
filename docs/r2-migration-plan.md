# Cloudflare R2 image migration plan

Status: implemented. Operator still fills R2 env and runs wipe dry-run / `--yes` locally.

## Audit findings

- Local disk: `apps/api-main/storage/listings/{id}/{n}.{ext}` via `media.service.ts` + `image-bytes.ts`
- Web: data URLs → `listings.create.ts` → disk; URLs `/api/v1/media/listings/:id/:n`
- Telegram: FSM `tg_file_id` → create → mirror bytes to bot photos route
- Mongo: `BotPhoto` on listing; no Media collection
- `storage/` not gitignored; some blobs tracked
- No R2/sharp/aws-sdk today

## Architecture decisions

1. R2 secrets only in `apps/api-main/.env`
2. `INTERNAL_API_KEY` + `X-Internal-Key` for bot media upload
3. API boots without R2 → `not_configured`, uploads 503
4. No local FS fallbacks after cutover
5. Media collection + denormalized listing photo refs
6. SmartImage duplicated in user + console
7. sharp for WebP variants + blurDataUrl
8. Private prefix helper for future receipts
9. Wipe script dry-run default; operator runs `--yes`

## Checklist

- [x] Plan doc written
- [x] shared-types media shapes
- [x] api-main storage client + pipeline + endpoints + stats + wipe
- [x] telegram-bot internal upload
- [x] apps/user SmartImage + upload
- [x] apps/console /storage + SmartImage
- [x] gitignore + delete local storage
- [x] typecheck / tests / final grep (api-main + console clean; media tests pass)

## How to get R2 env keys

1. Cloudflare Dashboard → R2 → Create bucket `jayla-media`
2. Enable public access (r2.dev subdomain or custom domain) → copy as `R2_PUBLIC_URL` (no trailing slash)
3. R2 → Manage R2 API Tokens → Create token (Object Read & Write) → `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY`
4. Account ID from sidebar → `R2_ACCOUNT_ID`
5. `R2_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com`
6. Generate long random `INTERNAL_API_KEY` (32+ chars); put same value in api-main and telegram-bot
7. Optional: API token with Analytics Read → `CLOUDFLARE_ANALYTICS_TOKEN`
8. Set `NEXT_PUBLIC_MEDIA_BASE_URL` in user + console to the same public URL

## Acceptance

Code paths implemented; verify after you fill R2 env:

- [ ] Web upload → R2 URLs + skeleton
- [ ] Bot post → R2 + channel file_ids
- [ ] Delete listing removes R2 objects
- [ ] Console /storage diagnose works
- [ ] Missing R2 env → 503 upload, health not_configured
