import { Elysia } from "elysia";
import { timingSafeEqual } from "node:crypto";
import { errorBody } from "../../lib/api-error";

function keysEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export const adminApiKeyPlugin = new Elysia({ name: "admin-api-key" }).onBeforeHandle(
  ({ request, set }) => {
    const expected = process.env.ADMIN_API_KEY;
    if (!expected) {
      set.status = 500;
      return errorBody("ADMIN_MISCONFIGURED", "Admin API key is not configured");
    }

    const provided = request.headers.get("x-admin-key") ?? "";
    if (!provided || !keysEqual(provided, expected)) {
      set.status = 401;
      return errorBody("UNAUTHORIZED", "Invalid admin key");
    }
  }
);