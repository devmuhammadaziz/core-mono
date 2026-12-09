import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConsoleRequestError } from "@/lib/api-error";
import { loginUpstream, publicSession } from "@/lib/auth-upstream";
import { writeSessionCookies } from "@/lib/cookies";
import { isSameOrigin } from "@/lib/same-origin";

const bodySchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
}).strict();

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return json({ error: { code: "CROSS_ORIGIN", message: "Cross-origin requests are not allowed" } }, 403);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: { code: "VALIDATION_ERROR", message: "Request validation failed" } }, 400);
  }

  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) {
    return json({ error: { code: "VALIDATION_ERROR", message: "Request validation failed" } }, 400);
  }

  try {
    const result = await loginUpstream(parsed.data.username, parsed.data.password);
    if (!result.ok) return json(result.body, result.status);
    const res = json({ data: publicSession(result.session) }, 200);
    writeSessionCookies(res, result.session.accessToken, result.session.refreshToken);
    return res;
  } catch (error) {
    if (error instanceof ConsoleRequestError) {
      return json({ error: { code: error.code, message: error.message } }, error.status);
    }
    return json({ error: { code: "UPSTREAM_ERROR", message: "Admin API request failed" } }, 502);
  }
}
