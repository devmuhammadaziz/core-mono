import type { FurnishLevel } from "@core/shared-types";

const NBSP = "\u00a0";

export function formatPrice(amount: number, locale = "ru-KZ"): string {
  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(amount);
  return `${formatted.replace(/\s/g, NBSP)}${NBSP}₸`;
}

export function formatPriceInput(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "";
  return new Intl.NumberFormat("ru-KZ", { maximumFractionDigits: 0 })
    .format(amount)
    .replace(/\s/g, NBSP);
}

export function parsePriceInput(value: string): number {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

export function formatArea(area: number): string {
  return `${area}${NBSP}м²`;
}

export function formatFloor(floor: number, totalFloors: number): string {
  return `${floor}/${totalFloors}${NBSP}этаж`;
}

export function formatRoomsLabel(
  rooms: number,
  labels: { studio: string; rooms: string }
): string {
  if (rooms <= 0) return labels.studio;
  if (rooms >= 5) return `5+${NBSP}${labels.rooms}`;
  return `${rooms}${NBSP}${labels.rooms}`;
}

export function formatFurnished(
  level: FurnishLevel,
  labels: Record<FurnishLevel, string>
): string {
  return labels[level];
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("7")) {
    return `+7${NBSP}${digits.slice(1, 4)}${NBSP}${digits.slice(4, 7)}${NBSP}${digits.slice(7, 9)}${NBSP}${digits.slice(9)}`;
  }
  if (digits.length >= 8 && digits.length <= 15) {
    return `+${digits}`;
  }
  return phone;
}

export function formatRelativeTime(
  iso: string,
  locale: string,
  labels: { today: string; yesterday: string; daysAgo: (n: number) => string }
): string {
  const date = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startThat = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startToday.getTime() - startThat.getTime()) / 86_400_000
  );
  if (diffDays <= 0) return labels.today;
  if (diffDays === 1) return labels.yesterday;
  if (diffDays < 7) return labels.daysAgo(diffDays);
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  }).format(date);
}
