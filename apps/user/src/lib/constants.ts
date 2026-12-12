import type { CityId, DealType, District, PricingPlan, RoomCount } from "@core/shared-types";
import {
  CITIES,
  DEFAULT_CITY,
  DISTRICTS_BY_CITY,
  districtsForCity,
} from "@core/shared-types";

export const LOCALES = ["ru", "kk", "en"] as const;
export type AppLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "ru";

export const SITE_NAME = "Jayla";
export const SITE_URL = "https://jayla.kz";
export const TELEGRAM_BOT_URL = "https://t.me/jayla_kz_bot";

/** Frozen for now — set true later to show «Проверено» badge + verified filter. */
export const SHOW_VERIFIED_BADGE = false;

export { CITIES, DEFAULT_CITY, DISTRICTS_BY_CITY, districtsForCity };
export type { CityId };

export const DISTRICTS: District[] = [...DISTRICTS_BY_CITY.astana];

export const ROOM_OPTIONS: RoomCount[] = [0, 1, 2, 3, 4];

export const COMPLEXES = [
  "Highvill",
  "Emerald Towers",
  "Talan Towers",
  "Нурсая",
  "Новый Город",
  "Алем",
  "Expo City",
  "Каскад",
  "Алтын Орда",
  "Тулпар",
  "Green Quarter",
  "Tokyo",
  "Crystal",
  "Premier Hall",
] as const;

/** Rent defaults kept for callers that do not pass deal type yet */
export const PRICE_MIN = 100_000;
export const PRICE_MAX = 700_000;
export const PRICE_STEP = 5_000;
export const PRICE_PRESETS = [200_000, 300_000, 400_000] as const;

export type PriceBounds = {
  min: number;
  max: number;
  step: number;
  presets: readonly number[];
};

export const RENT_PRICE: PriceBounds = {
  min: 100_000,
  max: 700_000,
  step: 5_000,
  presets: [200_000, 300_000, 400_000],
};

/** Sale prices in ₸ (full listing price, not monthly) */
export const SALE_PRICE: PriceBounds = {
  min: 10_000_000,
  max: 120_000_000,
  step: 500_000,
  presets: [25_000_000, 40_000_000, 60_000_000],
};

export function priceBoundsForDeal(dealType: DealType = "rent"): PriceBounds {
  return dealType === "sale" ? SALE_PRICE : RENT_PRICE;
}

export const LOCALE_LABELS: Record<(typeof LOCALES)[number], string> = {
  ru: "Русский",
  kk: "Қазақша",
  en: "English",
};

export const QUICK_FILTERS = [
  "nearMetro",
  "furnished",
  "pets",
  "newToday",
  "cheapest",
] as const;

export type QuickFilter = (typeof QUICK_FILTERS)[number];

export const PAGE_SIZE = 12;

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "standard",
    priceKzt: 5_000,
    days: 30,
    topPlacementDays: 0,
    highlight: false,
  },
  {
    id: "plus",
    priceKzt: 7_500,
    days: 30,
    topPlacementDays: 3,
    highlight: false,
  },
  {
    id: "max",
    priceKzt: 10_000,
    days: 30,
    topPlacementDays: 7,
    highlight: true,
  },
];

/** Neutral 10x10 gray JPEG blur for next/image placeholders */
export const BLUR_DATA_URL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAKAAoDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGcP//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//Z";

export const DEMO_EMAIL = "demo@jayla.kz";
export const DEMO_PASSWORD = "Demo12345";

export const KASPI_CARD_MOCK = "4400 43XX XXXX 1234";

export const CITY_CENTERS: Record<CityId, { lat: number; lng: number }> = {
  astana: { lat: 51.16, lng: 71.45 },
  almaty: { lat: 43.24, lng: 76.95 },
  shymkent: { lat: 42.34, lng: 69.59 },
  karaganda: { lat: 49.8, lng: 73.1 },
  aktobe: { lat: 50.28, lng: 57.21 },
  taraz: { lat: 42.9, lng: 71.37 },
  pavlodar: { lat: 52.28, lng: 76.97 },
  oskemen: { lat: 49.95, lng: 82.61 },
  semey: { lat: 50.41, lng: 80.25 },
  atyrau: { lat: 47.12, lng: 51.88 },
  kostanay: { lat: 53.21, lng: 63.62 },
  kyzylorda: { lat: 44.85, lng: 65.51 },
  petropavl: { lat: 54.87, lng: 69.15 },
  aktau: { lat: 43.65, lng: 51.2 },
  turkistan: { lat: 43.3, lng: 68.25 },
  oral: { lat: 51.23, lng: 51.37 },
};

/** Astana district map pins (legacy mock geo). */
export const DISTRICT_CENTERS: Partial<
  Record<District, { lat: number; lng: number; rate: number }>
> = {
  esil: { lat: 51.128, lng: 71.43, rate: 5200 },
  almaty: { lat: 51.152, lng: 71.46, rate: 4100 },
  saryarka: { lat: 51.18, lng: 71.42, rate: 3600 },
  baikonur: { lat: 51.16, lng: 71.4, rate: 3800 },
  nura: { lat: 51.1, lng: 71.42, rate: 3900 },
  koshi: { lat: 51.08, lng: 71.35, rate: 2800 },
};
