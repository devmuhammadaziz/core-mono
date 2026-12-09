import type { BannerLevel } from "@core/shared-types";

export const BANNER_DISMISS_COOKIE = "jayla_banner_off";

export type SiteNotice = {
  id: string;
  level: BannerLevel;
  text: string;
};

const LOCALES = ["ru", "kk", "en"] as const;
type LocaleCode = (typeof LOCALES)[number];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clip(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 300);
}

function localeOf(value: string): LocaleCode {
  if (value === "kk" || value === "en") return value;
  return "ru";
}

function levelOf(value: unknown): BannerLevel {
  if (value === "warning" || value === "critical") return value;
  return "info";
}

function textForLocale(value: unknown, locale: LocaleCode): string {
  if (typeof value === "string") return clip(value);
  if (!isRecord(value)) return "";
  const order: LocaleCode[] = [locale, "ru", "kk", "en"];
  for (const key of order) {
    const item = value[key];
    if (typeof item === "string") {
      const text = clip(item);
      if (text) return text;
    }
  }
  return "";
}

export function noticeId(level: BannerLevel, text: string): string {
  let hash = 5381;
  const raw = `${level}\n${text}`;
  for (let index = 0; index < raw.length; index += 1) {
    hash = Math.imul(hash, 33) ^ raw.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
}

export function dismissedBannerIds(raw: string | undefined): Set<string> {
  if (!raw) return new Set();
  const ids = raw
    .split(".")
    .map((part) => part.trim())
    .filter((part) => /^[a-z0-9]{1,16}$/.test(part));
  return new Set(ids);
}

function upsert(list: SiteNotice[], level: BannerLevel, text: string): void {
  const clean = clip(text);
  if (!clean) return;
  const rank: Record<BannerLevel, number> = { info: 0, warning: 1, critical: 2 };
  const existing = list.find((item) => item.text === clean);
  if (!existing) {
    list.push({ id: noticeId(level, clean), level, text: clean });
    return;
  }
  if (rank[level] > rank[existing.level]) {
    existing.level = level;
    existing.id = noticeId(level, clean);
  }
}

export function noticesFromConfig(payload: unknown, locale: string): SiteNotice[] {
  try {
    const root = isRecord(payload) ? payload : null;
    const config = root && isRecord(root.data) ? root.data : root;
    if (!config) return [];
    const code = localeOf(locale);
    const notices: SiteNotice[] = [];

    if (config.maintenanceMode === true) {
      upsert(notices, "critical", textForLocale(config.maintenanceMessage, code));
    }

    const banner = isRecord(config.banner) ? config.banner : null;
    const enabled = banner ? banner.enabled === true : config.bannerEnabled === true;
    if (enabled) {
      const text = banner
        ? textForLocale(banner.text, code) || textForLocale(config.bannerMessage, code)
        : textForLocale(config.bannerMessage, code);
      const level = levelOf(banner?.level ?? config.bannerLevel);
      upsert(notices, level, text);
    }

    return notices;
  } catch {
    return [];
  }
}

export async function loadPublicNotices(locale: string): Promise<SiteNotice[]> {
  const base = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!base) return [];
  const url = `${base.replace(/\/$/, "")}/api/v1/public/config`;
  try {
    const response = await fetch(url, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(1500),
      headers: { accept: "application/json" },
    });
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    return noticesFromConfig(payload, locale);
  } catch {
    return [];
  }
}
