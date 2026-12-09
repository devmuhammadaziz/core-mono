import { NextRequest, NextResponse } from "next/server";
import { ConsoleRequestError } from "@/lib/api-error";
import { apiInternalUrl, refreshUpstream, type AuthFailure, type IssuedSession } from "@/lib/auth-upstream";
import { ACCESS_COOKIE, REFRESH_COOKIE, clearSessionCookies, writeSessionCookies } from "@/lib/cookies";
import { isSameOrigin } from "@/lib/same-origin";

const SEGMENT = /^[A-Za-z0-9._~-]+$/;
const BLOCKED = new Set(["auth/login", "auth/refresh", "auth/logout"]);
const METHODS = new Set(["GET", "POST", "PATCH", "PUT", "DELETE"]);
const MAX_BODY = 2 * 1024 * 1024;
const refreshFlights = new Map<string, Promise<{ ok: true; session: IssuedSession } | AuthFailure>>();

function refreshOnce(refreshToken: string) {
  const existing = refreshFlights.get(refreshToken);
  if (existing) return existing;
  const flight = refreshUpstream(refreshToken).finally(() => {
    refreshFlights.delete(refreshToken);
  });
  refreshFlights.set(refreshToken, flight);
  return flight;
}

type TokenPair = { accessToken: string; refreshToken: string };

function jsonError(status: number, code: string, message: string, clear = false): NextResponse {
  const res = NextResponse.json(
    { error: { code, message } },
    { status, headers: { "cache-control": "no-store" } },
  );
  if (clear) clearSessionCookies(res);
  return res;
}

function resolveSuffix(path: string[]): string | null {
  if (path.length === 0 || path.length > 8) return null;
  if (path.some((part) => part === "." || part === ".." || !SEGMENT.test(part))) return null;
  const suffix = path.join("/");
  if (BLOCKED.has(suffix)) return null;
  return suffix;
}

function stripSecrets(payload: unknown): { payload: unknown; tokens: TokenPair | null } {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { payload, tokens: null };
  }
  const root = payload as Record<string, unknown>;
  const data = root.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { payload, tokens: null };
  }
  const record = data as Record<string, unknown>;
  const accessToken = record.accessToken;
  const refreshToken = record.refreshToken;
  if (typeof accessToken !== "string" && typeof refreshToken !== "string") {
    return { payload, tokens: null };
  }
  const nextData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key !== "accessToken" && key !== "refreshToken") nextData[key] = value;
  }
  const tokens =
    typeof accessToken === "string" && typeof refreshToken === "string" ? { accessToken, refreshToken } : null;
  return { payload: { ...root, data: nextData }, tokens };
}

async function callUpstream(
  suffix: string,
  request: NextRequest,
  accessToken: string | undefined,
  body: ArrayBuffer | undefined,
): Promise<Response> {
  const target = new URL(`${apiInternalUrl()}/api/v1/admin/${suffix}`);
  target.search = request.nextUrl.search;
  if (!target.pathname.startsWith("/api/v1/admin/")) {
    throw new ConsoleRequestError(404, "NOT_FOUND", "Not found");
  }
  const headers = new Headers();
  headers.set("accept", request.headers.get("accept") ?? "application/json");
  const contentType = request.headers.get("content-type");
  const method = request.method.toUpperCase();
  if (contentType && body && body.byteLength > 0) headers.set("content-type", contentType);
  if (accessToken) headers.set("authorization", `Bearer ${accessToken}`);
  const init: RequestInit = {
    method,
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
  };
  if (body && body.byteLength > 0 && method !== "GET" && method !== "HEAD") {
    init.body = body;
  }
  return fetch(target, init);
}

function isStreamed(contentType: string, disposition: string, suffix: string): boolean {
  return (
    contentType.startsWith("image/") ||
    contentType.includes("text/csv") ||
    contentType.includes("octet-stream") ||
    disposition.toLowerCase().includes("attachment") ||
    suffix.endsWith(".csv")
  );
}

export async function proxyAdmin(request: NextRequest, path: string[]): Promise<NextResponse> {
  const method = request.method.toUpperCase();
  if (!METHODS.has(method)) return jsonError(405, "METHOD_NOT_ALLOWED", "Method is not allowed");
  if (method !== "GET" && method !== "HEAD" && !isSameOrigin(request)) {
    return jsonError(403, "CROSS_ORIGIN", "Cross-origin requests are not allowed");
  }
  const suffix = resolveSuffix(path);
  if (!suffix) return jsonError(404, "NOT_FOUND", "Not found");

  let body: ArrayBuffer | undefined;
  if (method !== "GET" && method !== "HEAD") {
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY) return jsonError(413, "BODY_TOO_LARGE", "Request body is too large");
  }

  let access = request.cookies.get(ACCESS_COOKIE)?.value;
  let upstream: Response;
  try {
    upstream = await callUpstream(suffix, request, access, body);
  } catch (error) {
    if (error instanceof ConsoleRequestError) return jsonError(error.status, error.code, error.message);
    return jsonError(503, "API_UNREACHABLE", "Admin API is unreachable");
  }

  let rotated: TokenPair | null = null;
  if (upstream.status === 401) {
    const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
    if (refreshToken) {
      const refreshed = await refreshOnce(refreshToken);
      if (refreshed.ok) {
        rotated = {
          accessToken: refreshed.session.accessToken,
          refreshToken: refreshed.session.refreshToken,
        };
        try {
          upstream = await callUpstream(suffix, request, rotated.accessToken, body);
        } catch {
          return jsonError(503, "API_UNREACHABLE", "Admin API is unreachable");
        }
      } else if (refreshed.status === 401) {
        return jsonError(401, refreshed.body.error.code, refreshed.body.error.message, true);
      }
    }
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    return jsonError(502, "BAD_RESPONSE", "Unexpected response from admin API");
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  const disposition = upstream.headers.get("content-disposition") ?? "";
  if (isStreamed(contentType, disposition, suffix)) {
    const headers = new Headers({ "cache-control": "no-store", "x-content-type-options": "nosniff" });
    if (contentType) headers.set("content-type", contentType);
    if (disposition) headers.set("content-disposition", disposition);
    const res = new NextResponse(upstream.body, { status: upstream.status, headers });
    if (rotated) writeSessionCookies(res, rotated.accessToken, rotated.refreshToken);
    return res;
  }

  const text = await upstream.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      return jsonError(502, "BAD_RESPONSE", "Unexpected response from admin API");
    }
  }
  const stripped = stripSecrets(parsed);
  const res = NextResponse.json(stripped.payload, {
    status: upstream.status,
    headers: { "cache-control": "no-store" },
  });
  const tokens = stripped.tokens ?? rotated;
  if (tokens) writeSessionCookies(res, tokens.accessToken, tokens.refreshToken);
  return res;
}
