# Admin backend status (Prompt A)

- [x] shared-types additions
- [x] AdminUser, AdminSession, seed, JWT, login/refresh/logout/me/sessions/profile/change-password, lockout, tests
- [x] requireAdmin plugin, PASSWORD_CHANGE_REQUIRED gate, migrate old admin users route
- [x] audit log model, helper, route, wired into every mutation
- [x] metrics plugin, histograms, quantiles, rollups, routes, error events, tests
- [x] health poller, samples, incidents, alerts, heartbeat route, user /api/health
- [x] telemetry collect + salt + indexes + user-site client + custom events
- [x] analytics aggregation routes (traffic, funnel, vitals, marketplace, growth, bot-funnel)
- [x] bot: heartbeat sender, events emitter, jobs router, runtime settings, blocked/maintenance handling, photo mirroring
- [x] jobs routes + settings routes + public config + user-site banner
- [x] broadcasts models, routes, bot delivery
- [x] users/listings/search/dashboard admin routes + CSV exports
- [x] seed-demo script + README + .env.example updates
- [x] tests written, final self-review (auth on every admin route, audit on every mutation, indexes present)

## Notes
- First login: `admin` / `demo1234` (seeded when no admins and non-production, or `ALLOW_DEFAULT_ADMIN=true`). Forces password + username change.
- Console UI is Prompt B (`apps/console/CONSOLE_STATUS.md`).
- Legacy `/api/admin` post-status route still exists; prefer `/api/v1/admin/listings/*`.
