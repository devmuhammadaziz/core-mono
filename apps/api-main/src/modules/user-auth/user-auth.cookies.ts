import { env } from "../../config/env";

export const USER_ACCESS_COOKIE = "jayla_at";
export const USER_REFRESH_COOKIE = "jayla_rt";
export const GOOGLE_OAUTH_COOKIE = "jayla_g_oauth";

export const USER_ACCESS_MAX_AGE = 15 * 60;
export const USER_REFRESH_MAX_AGE = 30 * 24 * 60 * 60;
export const OAUTH_COOKIE_MAX_AGE = 10 * 60;

type HeaderSetter = { headers: { [key: string]: string | number | string[] | undefined } };

function cookiePair(name: string, value: string, maxAge: number, path: string): string {
  const secure = env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=${path}; Max-Age=${maxAge}${secure}`;
}

export function writeUserAuthCookies(
  set: HeaderSetter,
  accessToken: string,
  refreshToken: string,
): void {
  set.headers["set-cookie"] = [
    cookiePair(USER_ACCESS_COOKIE, accessToken, USER_ACCESS_MAX_AGE, "/"),
    cookiePair(USER_REFRESH_COOKIE, refreshToken, USER_REFRESH_MAX_AGE, "/api/v1/auth"),
  ];
}

export function clearUserAuthCookies(set: HeaderSetter): void {
  const secure = env.NODE_ENV === "production" ? "; Secure" : "";
  set.headers["set-cookie"] = [
    `${USER_ACCESS_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,
    `${USER_REFRESH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/api/v1/auth; Max-Age=0${secure}`,
  ];
}

export function writeOauthCookie(set: HeaderSetter, value: string): void {
  set.headers["set-cookie"] = cookiePair(
    GOOGLE_OAUTH_COOKIE,
    value,
    OAUTH_COOKIE_MAX_AGE,
    "/auth/google",
  );
}

export function clearOauthCookie(set: HeaderSetter): void {
  const secure = env.NODE_ENV === "production" ? "; Secure" : "";
  const existing = set.headers["set-cookie"];
  const clear = `${GOOGLE_OAUTH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/auth/google; Max-Age=0${secure}`;
  if (Array.isArray(existing)) {
    set.headers["set-cookie"] = [...existing, clear];
  } else if (typeof existing === "string" && existing) {
    set.headers["set-cookie"] = [existing, clear];
  } else {
    set.headers["set-cookie"] = clear;
  }
}

export function readCookie(header: string | null | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    try {
      const value = decodeURIComponent(part.slice(separator + 1).trim());
      return value || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}
