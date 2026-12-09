import type { NextRequest } from "next/server";

export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    return origin === request.nextUrl.origin;
  }
  const site = request.headers.get("sec-fetch-site");
  return site === "same-origin" || site === "none";
}
