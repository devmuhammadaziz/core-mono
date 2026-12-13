import { Elysia } from "elysia";
import { timingSafeEqual } from "node:crypto";
import { errorBody } from "../../lib/api-error";

function tokensEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export function verifyServiceToken(provided: string | null): boolean {
  const expected = process.env.SERVICE_TOKEN;
  if (!expected || !provided) {
    return false;
  }
  return tokensEqual(provided, expected);
}

// Scoped applies this check only to routes registered on the instance that uses the plugin.
export const botAuthPlugin = new Elysia({ name: "bot-service-auth" }).onBeforeHandle(
  { as: "scoped" },
  ({ request, set }) => {
    const expected = process.env.SERVICE_TOKEN;
    if (!expected) {
      set.status = 500;
      return errorBody("SERVICE_MISCONFIGURED", "Service token is not configured");
    }

    const provided = request.headers.get("x-service-token") ?? "";
    if (!provided || !tokensEqual(provided, expected)) {
      set.status = 401;
      return errorBody("UNAUTHORIZED", "Invalid service token");
    }
  }
);