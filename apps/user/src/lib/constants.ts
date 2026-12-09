import type { District, PricingPlan, RoomCount } from "@core/shared-types";

export const LOCALES = ["ru", "kk", "en"] as const;
export type AppLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "ru";

export const SITE_NAME = "Jayla";
export const SITE_URL = "https://jayla.kz";
export const TELEGRAM_BOT_URL = "https://t.me/jayla_kz_bot";

export const DISTRICTS: District[] = [
  "esil",
  "almaty",
  "saryarka",
  "baikonur",
  "nura",
  "koshi",
];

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

export const PRICE_MIN = 100_000;
export const PRICE_MAX = 700_000;
export const PRICE_STEP = 5_000;

export const PRICE_PRESETS = [200_000, 300_000, 400_000] as const;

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

export const DISTRICT_CENTERS: Record<
  Exclude<District, "koshi"> | "koshi",
  { lat: number; lng: number; rate: number }
> = {
  esil: { lat: 51.128, lng: 71.43, rate: 5200 },
  almaty: { lat: 51.152, lng: 71.46, rate: 4100 },
  saryarka: { lat: 51.18, lng: 71.42, rate: 3600 },
  baikonur: { lat: 51.16, lng: 71.4, rate: 3800 },
  nura: { lat: 51.1, lng: 71.42, rate: 3900 },
  koshi: { lat: 51.08, lng: 71.35, rate: 2800 },
};
