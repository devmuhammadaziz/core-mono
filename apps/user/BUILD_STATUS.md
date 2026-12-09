# Jayla user app — build status

## Foundation
- [x] Shared types extended in packages/shared-types
- [x] Pricing constants + blurDataURL helpers
- [x] Mock images wiring (mock-images.json only)
- [x] Mock data: 60 listings + 18 owners (seeded PRNG)
- [x] Mock DB (zustand + persist + 120ms delay + API comments)
- [x] next.config.ts CSP (frame-src OSM, local images)

## Layout & chrome
- [x] Header (nav, locale, ink Post, auth avatar dropdown)
- [x] BottomTabBar with favorites badge
- [x] Footer links to all static pages
- [x] AuthSheet + /login page (Google/Telegram/email, persist session)

## Core product routes
- [x] HOME `/` (hero search, categories, fresh, districts, recently viewed, telegram, landlord)
- [x] SEARCH `/listings` (URL filters, pills/sheet, chips, load more, save search, favorites)
- [x] DETAIL `/listings/[id]` (gallery, facts, map, contact, similar, metadata/JSON-LD)
- [x] FAVORITES `/favorites`
- [x] POST `/post` (+ edit mode, payment, success)
- [x] PROFILE overview `/profile`
- [x] PROFILE listings `/profile/listings`
- [x] PROFILE alerts `/profile/alerts`
- [x] PROFILE messages `/profile/messages`
- [x] PROFILE settings `/profile/settings`

## Static & system
- [x] `/landlords` `/pricing` `/how-it-works` `/help` `/contact` `/about` `/terms` `/privacy`
- [x] not-found / error / loading / sitemap / robots / hreflang metadata
- [x] i18n keys (ru/kk/en) for all UI strings
- [x] QA_CHECKLIST.md written
- [x] Dead-UI / iconsax / token / hardcoded-text pass
