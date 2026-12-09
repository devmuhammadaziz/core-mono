import { NextRequest, NextResponse } from "next/server";
import { ConsoleRequestError } from "@/lib/api-error";
import { publicSession, refreshUpstream } from "@/lib/auth-upstream";
import { REFRESH_COOKIE, clearSessionCookies, writeSessionCookies } from "@/lib/cookies";
import { safeNextPath } from "@/lib/safe-next";
import { isSameOrigin } from "@/lib/same-origin";

function loginRedirect(request: NextRequest, next: string): NextResponse {
  const url = new URL("/login", request.url);
  if (next !== "/") url.searchParams.set("next", next);
  const res = NextResponse.redirect(url);
  clearSessionCookies(res);
  res.headers.set("cache-control", "no-store");
  return res;
}

export async function GET(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return loginRedirect(request, next);

  try {
    const result = await refreshUpstream(refreshToken);
    if (!result.ok) return loginRedirect(request, next);
    const res = NextResponse.redirect(new URL(next, request.url));
    res.headers.set("cache-control", "no-store");
    writeSessionCookies(res, result.session.accessToken, result.session.refreshToken);
    return res;
  } catch (error) {
    if (error instanceof ConsoleRequestError && error.code === "MISCONFIGURED") {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: 500, headers: { "cache-control": "no-store" } },
      );
    }
    return loginRedirect(request, next);
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: "CROSS_ORIGIN", message: "Cross-origin requests are not allowed" } },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) {
    const res = NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
    clearSessionCookies(res);
    return res;
  }

  try {
    const result = await refreshUpstream(refreshToken);
    if (!result.ok) {
      const res = NextResponse.json(result.body, {
        status: result.status,
        headers: { "cache-control": "no-store" },
      });
      if (result.status === 401) clearSessionCookies(res);
      return res;
    }
    const res = NextResponse.json(
      { data: publicSession(result.session) },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
    writeSessionCookies(res, result.session.accessToken, result.session.refreshToken);
    return res;
  } catch (error) {
    const status = error instanceof ConsoleRequestError ? error.status : 502;
    const code = error instanceof ConsoleRequestError ? error.code : "UPSTREAM_ERROR";
    const message = error instanceof ConsoleRequestError ? error.message : "Admin API request failed";
    return NextResponse.json({ error: { code, message } }, { status, headers: { "cache-control": "no-store" } });
  }
}
