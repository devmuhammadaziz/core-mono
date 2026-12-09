import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { readAccessClaims } from "@/lib/access-claims";
import { ACCESS_COOKIE } from "@/lib/cookies";
import { safeNextPath } from "@/lib/safe-next";

function withPath(request: NextRequest): NextResponse {
  const headers = new Headers(request.headers);
  headers.set("x-console-path", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.next({ request: { headers } });
}

function isPublicApi(pathname: string): boolean {
  return pathname === "/api/auth/login" || pathname === "/api/auth/refresh" || pathname === "/api/auth/logout";
}

function isPasswordChangeApi(pathname: string): boolean {
  return (
    pathname === "/api/bff/auth/me" ||
    pathname === "/api/bff/auth/change-password" ||
    pathname === "/api/bff/auth/profile" ||
    pathname === "/api/auth/logout" ||
    pathname === "/api/auth/refresh"
  );
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicApi(pathname)) return withPath(request);

  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  const claims = token ? readAccessClaims(token) : null;
  const now = Math.floor(Date.now() / 1000);
  const fresh = claims !== null && claims.exp > now + 5;
  const mustChange = fresh && claims.mustChangePassword;

  if (pathname.startsWith("/api/")) {
    if (mustChange && !isPasswordChangeApi(pathname)) {
      return NextResponse.json(
        { error: { code: "PASSWORD_CHANGE_REQUIRED", message: "Change your password before continuing" } },
        { status: 403, headers: { "cache-control": "no-store" } },
      );
    }
    return withPath(request);
  }

  if (!fresh) {
    if (pathname === "/login") {
      if (!token) return withPath(request);
      const next = claims?.mustChangePassword ? "/force-password-change" : "/";
      return NextResponse.redirect(new URL(`/api/auth/refresh?next=${encodeURIComponent(next)}`, request.url));
    }
    if (token && claims) {
      const next = safeNextPath(`${pathname}${search}`);
      return NextResponse.redirect(new URL(`/api/auth/refresh?next=${encodeURIComponent(next)}`, request.url));
    }
    const next = safeNextPath(`${pathname}${search}`);
    const login = new URL("/login", request.url);
    if (next !== "/") login.searchParams.set("next", next);
    return NextResponse.redirect(login);
  }

  if (pathname === "/login") {
    return NextResponse.redirect(new URL(mustChange ? "/force-password-change" : "/", request.url));
  }
  if (mustChange && pathname !== "/force-password-change") {
    return NextResponse.redirect(new URL("/force-password-change", request.url));
  }
  if (!mustChange && pathname === "/force-password-change") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return withPath(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
