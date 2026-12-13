import { ApiError, apiGet, apiPatch, apiPost } from "@/lib/api-client";

export type UserType = "looking" | "posting" | "both";
export type UserLanguage = "ru" | "kk" | "en";

export type PublicUser = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  phoneVerified?: boolean;
  avatarUrl?: string;
  googleId?: string;
  telegramId?: number;
  googleLinked?: boolean;
  telegramLinked?: boolean;
  city?: string;
  userType?: UserType;
  language: UserLanguage;
  onboardingCompleted: boolean;
  role?: string;
  createdAt?: string;
};

export type OnboardingInput = {
  name: string;
  phone?: string;
  city: string;
  userType: UserType;
  language: UserLanguage;
  avatarUrl?: string;
};

export type ProfileInput = {
  name?: string;
  phone?: string;
  city?: string;
  language?: UserLanguage;
  avatarUrl?: string;
};

export type TelegramStart = {
  token: string;
  deepLink: string;
  expiresAt: string;
};

export type TelegramPoll =
  | { status: "pending" }
  | { status: "expired" }
  | { status: "conflict"; conflictReason?: string; conflictCode?: string }
  | { status: "ready"; user?: PublicUser; redirectTo?: string };

type DataEnvelope<T> = { data?: T };

const LANGUAGES: readonly UserLanguage[] = ["ru", "kk", "en"];
const USER_TYPES: readonly UserType[] = ["looking", "posting", "both"];

export function isUserLanguage(value: string): value is UserLanguage {
  return LANGUAGES.some((language) => language === value);
}

export function isUserType(value: string): value is UserType {
  return USER_TYPES.some((type) => type === value);
}

export function isPublicUser(value: unknown): value is PublicUser {
  if (!value || typeof value !== "object") return false;
  const user = value as Record<string, unknown>;
  const language = user.language;
  return (
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.onboardingCompleted === "boolean" &&
    typeof language === "string" &&
    isUserLanguage(language)
  );
}

function readUser(payload: DataEnvelope<unknown> | null): PublicUser | null {
  return isPublicUser(payload?.data) ? payload.data : null;
}

export async function getMe(cookie?: string): Promise<PublicUser | null> {
  try {
    const payload = await apiGet<DataEnvelope<unknown>>("/api/v1/auth/me", { cookie });
    return readUser(payload);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
}

export async function logout(): Promise<void> {
  await apiPost<{ data?: { ok?: boolean } }>("/api/v1/auth/logout", undefined, {
    skipRefresh: true,
  });
}

export async function startTelegram(options?: { link?: boolean }): Promise<TelegramStart> {
  const payload = await apiPost<DataEnvelope<TelegramStart>>("/api/v1/auth/telegram/start", {
    ...(options?.link ? { link: true } : {}),
  });
  const data = payload.data;
  if (!data?.token || !data.deepLink) {
    throw new ApiError(500, "INVALID_RESPONSE", "Telegram login did not start");
  }
  return data;
}

export async function pollTelegramStatus(token: string): Promise<TelegramPoll> {
  const payload = await apiGet<
    DataEnvelope<{
      status?: string;
      user?: unknown;
      redirectTo?: string;
      conflictReason?: string;
      conflictCode?: string;
    }>
  >(`/api/v1/auth/telegram/status/${encodeURIComponent(token)}`);
  const data = payload.data;
  if (data?.status === "ready") {
    return {
      status: "ready",
      user: isPublicUser(data.user) ? data.user : undefined,
      redirectTo: data.redirectTo,
    };
  }
  if (data?.status === "conflict") {
    return {
      status: "conflict",
      conflictReason: data.conflictReason,
      conflictCode: data.conflictCode,
    };
  }
  if (data?.status === "pending") return { status: "pending" };
  return { status: "expired" };
}

export async function submitSupport(input: {
  name: string;
  message: string;
  reason?: string;
  phone?: string;
}): Promise<{ id: string }> {
  const payload = await apiPost<DataEnvelope<{ id: string }>>("/api/v1/support/contact", {
    reason: input.reason ?? "telegram_conflict",
    message: input.message,
    name: input.name,
    ...(input.phone ? { phone: input.phone } : {}),
  });
  return { id: payload.data?.id ?? "" };
}

export async function completeOnboarding(input: OnboardingInput): Promise<PublicUser> {
  const payload = await apiPatch<DataEnvelope<unknown>>("/api/v1/auth/onboarding", input);
  const user = readUser(payload);
  if (!user) throw new ApiError(500, "INVALID_RESPONSE", "Profile was not saved");
  return user;
}

export async function updateProfile(input: ProfileInput): Promise<PublicUser> {
  const payload = await apiPatch<DataEnvelope<unknown>>("/api/v1/auth/profile", input);
  const user = readUser(payload);
  if (!user) throw new ApiError(500, "INVALID_RESPONSE", "Profile was not saved");
  return user;
}
