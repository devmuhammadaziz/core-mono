import { createHash } from "node:crypto";
import { almatyDateKey } from "../health/health.time";

export const MAX_TELEMETRY_BODY_BYTES = 8 * 1024;

const BOT_UA =
  /bot\b|crawler|spider|slurp|headless|preview|wget|curl|python-requests|go-http-client|lighthouse|petalbot|semrush|ahrefs|yandex|baidu|duckduck|facebookexternalhit|embedly|quora|pinterest|whatsapp|discordbot|applebot|bingbot|googlebot|telegrambot/i;

const ONE_EIGHTY_DAYS_MS = 180 * 24 * 60 * 60 * 1000;

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  const value = userAgent?.trim() ?? "";
  if (!value) return true;
  return BOT_UA.test(value);
}

export function isDoNotTrack(header: string | null | undefined): boolean {
  return header?.trim() === "1";
}

export function originAllowed(origin: string | null | undefined, allowedOrigin: string): boolean {
  if (!origin) return true;
  return origin === allowedOrigin;
}

export function contentLengthTooLarge(
  header: string | null | undefined,
  maxBytes = MAX_TELEMETRY_BODY_BYTES,
): boolean {
  if (!header) return false;
  const size = Number(header);
  return Number.isFinite(size) && size > maxBytes;
}

export function payloadTooLarge(json: string, maxBytes = MAX_TELEMETRY_BODY_BYTES): boolean {
  return Buffer.byteLength(json) > maxBytes;
}

export function readClientAddress(address: string | null | undefined): string {
  const normalized = address?.replace(/^::ffff:/, "").trim() ?? "";
  if (!normalized || normalized.length > 64 || /\s/.test(normalized)) return "unknown";
  return normalized;
}

export function visitorId(salt: string, ip: string, userAgent: string): string {
  return createHash("sha256").update(`${salt}${ip}${userAgent}`).digest("hex").slice(0, 16);
}

export function telegramVisitorId(telegramId: number): string {
  return createHash("sha256").update(`telegram:${telegramId}`).digest("hex").slice(0, 16);
}

export function saltIsCurrent(createdAt: Date, now: Date): boolean {
  return almatyDateKey(createdAt) === almatyDateKey(now);
}

export function clampEventTime(at: Date, now: Date): Date {
  const time = at.getTime();
  if (!Number.isFinite(time)) return now;
  const min = now.getTime() - ONE_EIGHTY_DAYS_MS;
  const max = now.getTime() + 60_000;
  if (time < min) return new Date(min);
  if (time > max) return now;
  return at;
}

export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  allow(key: string, now = Date.now()): boolean {
    const start = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((stamp) => stamp > start);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.prune(start);
    return true;
  }

  private prune(start: number): void {
    for (const [key, stamps] of this.hits) {
      if (stamps.every((stamp) => stamp <= start)) this.hits.delete(key);
    }
  }
}

export const telemetryIpLimiter = new SlidingWindowLimiter(60, 60_000);
