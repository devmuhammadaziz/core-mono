import type { NextResponse } from "next/server";

export const ACCESS_COOKIE = "jc_at";
export const REFRESH_COOKIE = "jc_rt";
export const ACCESS_MAX_AGE = 15 * 60;
export const REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

/** Document requests never receive the refresh token. The BFF path lets a 401 rotate once. */
const REFRESH_PATHS = ["/api/auth", "/api/bff"] as const;

function secureSuffix(): string {
  return process.env.NODE_ENV === "production" ? "; Secure" : "";
}

function serialize(name: string, value: string, path: string, maxAge: number): string {
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=${path}; Max-Age=${maxAge}${secureSuffix()}`;
}

export function writeSessionCookies(response: NextResponse, accessToken: string, refreshToken: string): void {
  response.headers.append("set-cookie", serialize(ACCESS_COOKIE, accessToken, "/", ACCESS_MAX_AGE));
  for (const path of REFRESH_PATHS) {
    response.headers.append(
      "set-cookie",
      serialize(REFRESH_COOKIE, refreshToken, path, REFRESH_MAX_AGE),
    );
  }
}

export function clearSessionCookies(response: NextResponse): void {
  response.headers.append("set-cookie", serialize(ACCESS_COOKIE, "", "/", 0));
  for (const path of REFRESH_PATHS) {
    response.headers.append("set-cookie", serialize(REFRESH_COOKIE, "", path, 0));
  }
}
