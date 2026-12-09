import { NextRequest, NextResponse } from "next/server";
import { logoutUpstream } from "@/lib/auth-upstream";
import { ACCESS_COOKIE, REFRESH_COOKIE, clearSessionCookies } from "@/lib/cookies";
import { isSameOrigin } from "@/lib/same-origin";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { error: { code: "CROSS_ORIGIN", message: "Cross-origin requests are not allowed" } },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }

  const access = request.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  await logoutUpstream(access, refresh);
  const res = NextResponse.json(
    { data: { loggedOut: true } },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
  clearSessionCookies(res);
  return res;
}
