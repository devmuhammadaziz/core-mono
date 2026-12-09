# UI QA — click-by-click

Open `/ru/dev/ui` first, then walk product pages. Target: desktop 1280 and mobile 360.

## Foundation (`/ru/dev/ui`)
1. Confirm every section renders in light theme.
2. Tab through Select (field + pill): Arrow keys, typeahead, Enter selects, check mark on current, Esc closes, no clipping.
3. Combobox: type “Есиль”, empty state for nonsense, select group items with counts.
4. Popover / Dropdown / Tooltip: hover + keyboard highlight = canvas bg; selected = primary-soft + check.
5. Switch / Checkbox hit area ≥44px; ToggleGroup rooms select multi; dual Slider moves both thumbs.
6. Tabs switch; Accordion opens/closes with chevron rotate.
7. Dialog and Drawer open with title; sticky footer CTA works; Esc closes.
8. Input error/helper; PriceInput formats with spaces + ₸; PhoneInput keeps +7 prefix.
9. Toast appears restyled (ink surface).
10. SearchBar segments open popovers; mobile column: collapsed bar opens drawer accordion + sticky CTA.
11. ListingCard price/area use NBSP units; Lightbox opens with counter, thumbs, arrows, share, favorite, Esc returns focus.

## Locale + header
1. Locale menu shows Русский / Қазақша / English with check on current; path+query preserved.
2. Signed-in avatar opens DropdownMenu; logout works.
## Home
1. Hero image clipped; SearchBar fully visible overlapping bottom edge with shadow (not cut off).
2. Desktop: Where / Rooms / Price popovers; Найти navigates to `/listings` with params.
3. Mobile 360: single collapsed bar → full drawer → sticky show CTA.

## `/listings`
1. No outer bordered filter box.
2. Pills District / Rooms / Price / More never wrap; horizontal scroll + edge fade on narrow screens.
3. Each pill popover shows live “Показать N”; More = Dialog desktop / Drawer mobile.
4. Verified Switch and Sort DropdownMenu on desktop.
5. Active chips row only when filters active; clear all resets.
6. Cards update without hydration mismatch.

## Detail
1. H1 is 22/28 mobile, 28/34 desktop, balanced; area/floor/price never split mid-unit.
2. Gallery mosaic opens Embla lightbox; swipe, arrows, thumbs, keyboard, share, favorite.
3. Message / Report sheets are Drawers with designed controls (no native textarea chrome).

## Post / profile / auth
1. Post wizard: Select, ToggleGroup rooms, PriceInput, PhoneInput, Textarea counter — no native select/checkbox.
2. Profile settings: PhoneInput; alerts: Switch for Telegram notify.
3. Auth sheet is Drawer; Google / Telegram / email still work.

## Console
1. Dev overlay shows 0 Issues: no hydration warnings, no missing Dialog Title/Description, no next/image sizes warnings for touched surfaces.
