import { clampEventTime, telegramVisitorId } from "./telemetry.policy";

export type PageviewInput = {
  type: "pageview";
  path: string;
  referrer?: string;
  locale: string;
  device: "mobile" | "tablet" | "desktop";
};

export type VitalsInput = {
  type: "vitals";
  name: "LCP" | "INP" | "CLS" | "TTFB";
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  path: string;
};

export type CustomEventName =
  | "search"
  | "listing_view"
  | "phone_reveal"
  | "telegram_click"
  | "message_sent"
  | "favorite_add"
  | "share"
  | "post_start";

export type CustomEventInput = {
  type: "event";
  name: CustomEventName;
  path?: string;
  listingId?: string;
  meta?: Record<string, string | number | boolean>;
};

export type CollectEventInput = PageviewInput | VitalsInput | CustomEventInput;

export type BotEventType =
  | "start"
  | "registered"
  | "post_started"
  | "post_step"
  | "post_abandoned"
  | "post_submitted"
  | "confirmed";

export type BotEventInput = {
  type: BotEventType;
  telegramId: number;
  at: Date;
  step?: string;
};

export type StoredTelemetry = {
  name: string;
  anonymousId: string;
  path?: string;
  props?: Record<string, string | number | boolean>;
  at: Date;
};

const SAFE_KEY = /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/;
const BLOCKED_KEYS = new Set(["constructor", "prototype", "proto"]);

export function cleanPath(path: string): string {
  const withoutQuery = path.split("?")[0]?.split("#")[0] ?? "/";
  const trimmed = withoutQuery.trim().slice(0, 200);
  if (!trimmed.startsWith("/")) return `/${trimmed}`.slice(0, 200);
  return trimmed || "/";
}

export function cleanReferrer(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim().slice(0, 300);
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return `${url.origin}${url.pathname}`.slice(0, 200);
  } catch {
    return "";
  }
}

export function cleanStep(step: string | undefined): string | undefined {
  if (!step) return undefined;
  const normalized = step.trim().toLowerCase();
  if (!/^[a-z0-9_]{1,40}$/.test(normalized)) return undefined;
  return normalized;
}

export function sanitizeProps(
  meta: Record<string, string | number | boolean> | undefined,
): Record<string, string | number | boolean> | undefined {
  if (!meta) return undefined;
  const props: Record<string, string | number | boolean> = {};
  let count = 0;
  for (const [key, value] of Object.entries(meta)) {
    if (count >= 8) break;
    if (!SAFE_KEY.test(key) || BLOCKED_KEYS.has(key) || key.includes(".")) continue;
    if (typeof value === "string") {
      const trimmed = value.trim().slice(0, 80);
      if (!trimmed) continue;
      props[key] = trimmed;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      props[key] = value;
    } else if (typeof value === "boolean") {
      props[key] = value;
    } else {
      continue;
    }
    count += 1;
  }
  return Object.keys(props).length > 0 ? props : undefined;
}

export function toStoredEvent(
  event: CollectEventInput,
  anonymousId: string,
  now = new Date(),
): StoredTelemetry {
  if (event.type === "pageview") {
    const props: Record<string, string | number | boolean> = {
      locale: event.locale,
      device: event.device,
    };
    const referrer = cleanReferrer(event.referrer);
    if (referrer) props.referrer = referrer;
    return {
      name: "pageview",
      anonymousId,
      path: cleanPath(event.path),
      props,
      at: now,
    };
  }

  if (event.type === "vitals") {
    return {
      name: "vitals",
      anonymousId,
      path: cleanPath(event.path),
      props: { metric: event.name, value: event.value, rating: event.rating },
      at: now,
    };
  }

  const props = sanitizeProps(event.meta) ?? {};
  if (event.listingId) props.listingId = event.listingId.slice(0, 64);
  const stored: StoredTelemetry = {
    name: event.name,
    anonymousId,
    at: now,
  };
  if (event.path) stored.path = cleanPath(event.path);
  if (Object.keys(props).length > 0) stored.props = props;
  return stored;
}

export function toBotStoredEvent(event: BotEventInput, now = new Date()): StoredTelemetry {
  const step = cleanStep(event.step);
  const stored: StoredTelemetry = {
    name: `bot_${event.type}`,
    anonymousId: telegramVisitorId(event.telegramId),
    at: clampEventTime(event.at, now),
  };
  if (step) stored.props = { step };
  return stored;
}
