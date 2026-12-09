import { cache } from "react";
import { cookies } from "next/headers";
import type { AdminUserDTO } from "@core/shared-types";
import { ConsoleRequestError } from "@/lib/api-error";
import { apiInternalUrl } from "@/lib/auth-upstream";
import { ACCESS_COOKIE } from "@/lib/cookies";

function isAdminUser(value: unknown): value is AdminUserDTO {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.username === "string" &&
    typeof record.role === "string" &&
    typeof record.mustChangePassword === "boolean" &&
    typeof record.disabled === "boolean" &&
    typeof record.createdAt === "string"
  );
}

export const getMe = cache(async (): Promise<AdminUserDTO | null> => {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;

  let res: Response;
  try {
    res = await fetch(`${apiInternalUrl()}/api/v1/admin/auth/me`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    if (error instanceof ConsoleRequestError) throw error;
    throw new ConsoleRequestError(503, "API_UNREACHABLE", "Admin API is unreachable");
  }

  if (res.status === 401) return null;
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok || !json || typeof json !== "object" || !("data" in json) || !isAdminUser(json.data)) {
    throw new ConsoleRequestError(res.ok ? 502 : res.status, "UPSTREAM_ERROR", "Could not load the session");
  }
  return json.data;
});

export async function requireMe(): Promise<AdminUserDTO> {
  const me = await getMe();
  if (!me) {
    throw new ConsoleRequestError(401, "UNAUTHORIZED", "Authentication required");
  }
  return me;
}
