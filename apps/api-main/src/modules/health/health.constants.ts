export const HEALTH_SERVICES = [
  "api",
  "mongodb",
  "telegram_bot",
  "user_website",
  "telegram_api",
  "channel_access",
  "admin_group_access",
  "console",
  "host",
] as const;

export type HealthServiceName = (typeof HEALTH_SERVICES)[number];

export const HEALTH_LABELS: Record<HealthServiceName, string> = {
  api: "API",
  mongodb: "MongoDB",
  telegram_bot: "Telegram bot",
  user_website: "User website",
  telegram_api: "Telegram API",
  channel_access: "Channel access",
  admin_group_access: "Admin group",
  console: "Console",
  host: "Host",
};

export const HEALTH_INTERVAL_MS = 30_000;
export const BOT_STALE_MS = 90_000;
export const TELEGRAM_ERROR_WINDOW_MS = 5 * 60_000;
export const BOT_ERROR_DEGRADED_OVER = 5;
export const EVENT_LOOP_SLOW_MS = 100;
export const MONGO_SLOW_MS = 200;
export const HTTP_SLOW_MS = 1_500;
export const TELEGRAM_API_SLOW_MS = 800;
export const HTTP_TIMEOUT_MS = 3_000;
export const DB_SIZE_INTERVAL_MS = 5 * 60_000;
export const HOST_LOAD_PER_CPU = 1.5;
export const HOST_MEMORY_USED = 0.9;
export const HOST_DISK_FREE = 0.1;

export const HEALTH_RANGES = ["1h", "6h", "24h", "7d", "30d", "90d"] as const;

export type HealthRange = (typeof HEALTH_RANGES)[number];

export function isHealthService(value: string): value is HealthServiceName {
  return (HEALTH_SERVICES as readonly string[]).includes(value);
}

export function isHealthRange(value: string): value is HealthRange {
  return (HEALTH_RANGES as readonly string[]).includes(value);
}
