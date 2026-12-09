import type {
  AppSettingsDTO,
  BannerLevel,
  BannerTextDTO,
  PublicConfigDTO,
  RuntimeSettingsDTO,
} from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import type { RequestMeta } from "../../lib/request-meta";
import { publicText } from "../../lib/search-text";
import { env } from "../../config/env";
import { APP_SETTINGS_KEY, AppSettingsModel } from "../../models/AppSettings";

const CACHE_MS = 5_000;

type SettingsPatch = Partial<{
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationsOpen: boolean;
  listingsOpen: boolean;
  dailyPostLimit: number;
  maxPendingPerUser: number;
  bannerEnabled: boolean;
  bannerLevel: BannerLevel;
  bannerMessage: string;
  bannerText: Partial<BannerTextDTO>;
  telegramAlertsEnabled: boolean;
}>;

type SettingsSource = {
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  registrationsOpen?: boolean;
  listingsOpen?: boolean;
  dailyPostLimit?: number;
  maxPendingPerUser?: number;
  bannerEnabled?: boolean;
  bannerLevel?: string;
  bannerMessage?: string;
  bannerText?: Partial<BannerTextDTO>;
  telegramAlertsEnabled?: boolean;
  updatedAt?: Date;
};

let cached: { at: number; value: AppSettingsDTO } | null = null;

export function clearSettingsCache(): void {
  cached = null;
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === 11000;
}

function bannerLevelOf(value: string | undefined): BannerLevel {
  if (value === "warning" || value === "critical") return value;
  return "info";
}

function bannerTextOf(value: Partial<BannerTextDTO> | undefined): BannerTextDTO {
  return {
    ru: value?.ru ?? "",
    kk: value?.kk ?? "",
    en: value?.en ?? "",
  };
}

function localeOrFallback(specific: string, fallback: string): string {
  const trimmed = specific.trim();
  return trimmed || fallback;
}

export function toSettingsDto(doc: SettingsSource): AppSettingsDTO {
  return {
    maintenanceMode: doc.maintenanceMode ?? false,
    maintenanceMessage: doc.maintenanceMessage ?? "",
    registrationsOpen: doc.registrationsOpen ?? true,
    listingsOpen: doc.listingsOpen ?? true,
    dailyPostLimit: doc.dailyPostLimit ?? env.DAILY_POST_LIMIT,
    maxPendingPerUser: doc.maxPendingPerUser ?? env.MAX_PENDING_PER_USER,
    bannerEnabled: doc.bannerEnabled ?? false,
    bannerLevel: bannerLevelOf(doc.bannerLevel),
    bannerMessage: doc.bannerMessage ?? "",
    bannerText: bannerTextOf(doc.bannerText),
    telegramAlertsEnabled: doc.telegramAlertsEnabled ?? true,
    updatedAt: (doc.updatedAt ?? new Date()).toISOString(),
  };
}

function defaults() {
  return {
    key: APP_SETTINGS_KEY,
    maintenanceMode: false,
    maintenanceMessage: "",
    registrationsOpen: true,
    listingsOpen: true,
    dailyPostLimit: env.DAILY_POST_LIMIT,
    maxPendingPerUser: env.MAX_PENDING_PER_USER,
    bannerEnabled: false,
    bannerLevel: "info" as const,
    bannerMessage: "",
    bannerText: { ru: "", kk: "", en: "" },
    telegramAlertsEnabled: true,
    updatedAt: new Date(),
  };
}

async function loadSettings(): Promise<AppSettingsDTO> {
  const existing = await AppSettingsModel.findOne({ key: APP_SETTINGS_KEY }).lean();
  if (existing) {
    return toSettingsDto(existing);
  }
  try {
    const created = await AppSettingsModel.create(defaults());
    return toSettingsDto(created);
  } catch (error) {
    if (!isDuplicateKey(error)) {
      throw error;
    }
    const again = await AppSettingsModel.findOne({ key: APP_SETTINGS_KEY }).lean();
    if (!again) {
      throw new ApiError(500, "SETTINGS_MISSING", "Settings could not be loaded");
    }
    return toSettingsDto(again);
  }
}

export async function getAppSettings(): Promise<AppSettingsDTO> {
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return cached.value;
  }
  const value = await loadSettings();
  cached = { at: Date.now(), value };
  return value;
}

export async function getPublicConfig(): Promise<PublicConfigDTO> {
  const settings = await getAppSettings();
  const fallback = settings.bannerMessage;
  return {
    maintenanceMode: settings.maintenanceMode,
    maintenanceMessage: settings.maintenanceMessage,
    bannerEnabled: settings.bannerEnabled,
    bannerMessage: settings.bannerMessage,
    banner: {
      enabled: settings.bannerEnabled,
      level: settings.bannerLevel,
      text: {
        ru: localeOrFallback(settings.bannerText.ru, fallback),
        kk: localeOrFallback(settings.bannerText.kk, fallback),
        en: localeOrFallback(settings.bannerText.en, fallback),
      },
    },
  };
}

export async function getRuntimeSettings(): Promise<RuntimeSettingsDTO> {
  const settings = await getAppSettings();
  return { ...settings, postingEnabled: settings.listingsOpen };
}

function integerIn(value: number, min: number, max: number, code: string): number {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new ApiError(422, code, "Setting is outside the allowed range");
  }
  return value;
}

export async function updateAppSettings(
  patch: SettingsPatch,
  actor: { id: string; username: string },
  meta: RequestMeta,
): Promise<AppSettingsDTO> {
  const $set: Record<string, string | number | boolean | Date> = {
    updatedAt: new Date(),
    updatedBy: actor.username.slice(0, 64),
  };
  if (patch.maintenanceMode !== undefined) $set.maintenanceMode = patch.maintenanceMode;
  if (patch.maintenanceMessage !== undefined) {
    $set.maintenanceMessage = publicText(patch.maintenanceMessage, 300);
  }
  if (patch.registrationsOpen !== undefined) $set.registrationsOpen = patch.registrationsOpen;
  if (patch.listingsOpen !== undefined) $set.listingsOpen = patch.listingsOpen;
  if (patch.dailyPostLimit !== undefined) {
    $set.dailyPostLimit = integerIn(patch.dailyPostLimit, 1, 100, "INVALID_LIMIT");
  }
  if (patch.maxPendingPerUser !== undefined) {
    $set.maxPendingPerUser = integerIn(patch.maxPendingPerUser, 1, 50, "INVALID_LIMIT");
  }
  if (patch.bannerEnabled !== undefined) $set.bannerEnabled = patch.bannerEnabled;
  if (patch.bannerLevel !== undefined) $set.bannerLevel = patch.bannerLevel;
  if (patch.bannerMessage !== undefined) $set.bannerMessage = publicText(patch.bannerMessage, 300);
  if (patch.bannerText?.ru !== undefined) $set["bannerText.ru"] = publicText(patch.bannerText.ru, 300);
  if (patch.bannerText?.kk !== undefined) $set["bannerText.kk"] = publicText(patch.bannerText.kk, 300);
  if (patch.bannerText?.en !== undefined) $set["bannerText.en"] = publicText(patch.bannerText.en, 300);
  if (patch.telegramAlertsEnabled !== undefined) $set.telegramAlertsEnabled = patch.telegramAlertsEnabled;

  if (Object.keys($set).length === 2) {
    throw new ApiError(400, "EMPTY_PATCH", "No settings to update");
  }

  await getAppSettings();
  const updated = await AppSettingsModel.findOneAndUpdate(
    { key: APP_SETTINGS_KEY },
    { $set },
    { new: true },
  ).lean();
  if (!updated) {
    throw new ApiError(500, "SETTINGS_MISSING", "Settings could not be saved");
  }
  clearSettingsCache();

  const auditMeta: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries($set)) {
    if (key === "updatedAt" || key === "updatedBy") continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      auditMeta[key] = value;
    }
  }
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "settings.update",
    targetType: "settings",
    targetId: APP_SETTINGS_KEY,
    meta: auditMeta,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return toSettingsDto(updated);
}
