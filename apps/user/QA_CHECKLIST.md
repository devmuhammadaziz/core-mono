# Jayla manual QA checklist

## Setup
1. `cd apps/user && pnpm add zustand` (if missing)
2. `pnpm install` from monorepo root if needed
3. `pnpm dev` inside `apps/user`
4. Open `http://localhost:3000/ru`
5. Demo login: `demo@jayla.kz` / `Demo12345`

## Home
- [ ] Hero photo loads, SearchBar overlaps hero
- [ ] District / rooms / price search navigates to `/listings` with params
- [ ] Category rail filters work
- [ ] Fresh listings show 8 cards with real photos
- [ ] District bento tiles open filtered search with counts
- [ ] Telegram band opens bot URL
- [ ] Landlord banner goes to `/post`
- [ ] Locale switch keeps path + query

## Search
- [ ] `/listings` shows ~60 ACTIVE results paginated (12)
- [ ] Filter pills / mobile sheet update URL and count
- [ ] Active chips remove filters; Clear all works
- [ ] Sort changes order
- [ ] Load more appends next page
- [ ] Save search requires login, then appears in Profile → Alerts
- [ ] Favorite heart requires login, then toggles

## Detail
- [ ] Open any `jl-*` listing
- [ ] Gallery mosaic + fullscreen lightbox (arrows, Esc, thumbs)
- [ ] Show phone requires login then reveals `+7 700 000 00 NN`
- [ ] Telegram / message / share / report / favorite work
- [ ] Map loads OSM iframe after “Show map”
- [ ] Similar rail shows same-district cards
- [ ] Unknown id → not-found

## Auth / Favorites / Post / Profile
- [ ] `/login` demo account works; Google/Telegram mock sign-in works
- [ ] Header avatar menu: listings, favorites, alerts, settings, logout
- [ ] `/favorites` grid + empty/guest states
- [ ] `/post` 5 steps, photos compress, Kaspi + PDF, submit → my listings
- [ ] Dev “Simulate admin approval” makes listing ACTIVE and searchable
- [ ] Profile settings: save profile, password, delete account

## Static / system
- [ ] Footer links: landlords, pricing, how-it-works, help, contact, about, terms, privacy
- [ ] Help FAQ search filters questions
- [ ] Contact form shows toast
- [ ] `/sitemap.xml` and `/robots.txt` respond
- [ ] Dark mode + 360px mobile bottom tabs with favorites badge
