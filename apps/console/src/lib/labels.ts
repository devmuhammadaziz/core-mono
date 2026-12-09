import type {
  BotListingStatus,
  BroadcastAudience,
  BroadcastStatus,
  CityId,
  IncidentSeverity,
} from "@core/shared-types";
import { CITIES } from "@core/shared-types";

export function titleLabel(value: string): string {
  return value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function cityLabel(city: string): string {
  return titleLabel(city);
}

export function isCityId(value: string | undefined): value is CityId {
  return typeof value === "string" && CITIES.some((city) => city === value);
}

export const LISTING_STATUSES: BotListingStatus[] = [
  "PENDING_REVIEW",
  "PUBLISHING",
  "ACTIVE",
  "REJECTED",
  "WITHDRAWN",
  "EXPIRED",
];

export const LISTING_STATUS_LABEL: Record<BotListingStatus, string> = {
  PENDING_REVIEW: "Pending",
  PUBLISHING: "Publishing",
  ACTIVE: "Active",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};

export const BROADCAST_STATUS_LABEL: Record<BroadcastStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  sending: "Sending",
  sent: "Sent",
  failed: "Failed",
  cancelled: "Cancelled",
};

export const AUDIENCE_LABEL: Record<BroadcastAudience, string> = {
  all: "Everyone reachable",
  telegram: "Telegram users",
  landlords: "Landlords",
  staff: "Staff",
};

export const AUDIENCE_HINT: Record<BroadcastAudience, string> = {
  all: "Telegram users and staff accounts that can receive a message.",
  telegram: "People who joined through the Telegram bot.",
  landlords: "Users with at least one listing.",
  staff: "Console accounts with a Telegram id.",
};

export const SERVICE_LABEL: Record<string, string> = {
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

export function serviceLabel(service: string): string {
  return SERVICE_LABEL[service] ?? titleLabel(service);
}

export const SEVERITY_LABEL: Record<IncidentSeverity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};
