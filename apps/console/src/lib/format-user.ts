import type { TelegramUserDTO } from "@core/shared-types";

const dateTime = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatUserDisplayName(user: TelegramUserDTO): string {
  const parts = [user.firstName, user.lastName].filter(Boolean);
  if (parts.length > 0) {
    return parts.join(" ");
  }
  if (user.username) {
    return `@${user.username}`;
  }
  return `ID ${user.telegramId}`;
}

export function formatDateTime(iso: string | undefined): string {
  if (!iso) {
    return "—";
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return "—";
  }
  return dateTime.format(d);
}

export function formatStatCount(value: number): string {
  return new Intl.NumberFormat("ru-KZ").format(value).replace(/\s/g, "\u00a0");
}