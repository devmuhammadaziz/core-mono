import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ConsoleRequestError, errorCode, errorMessage } from "@/lib/api-error";
import { apiInternalUrl } from "@/lib/auth-upstream";
import { ACCESS_COOKIE } from "@/lib/cookies";
import { safeNextPath } from "@/lib/safe-next";

async function redirectToRefresh(): Promise<never> {
  const path = (await headers()).get("x-console-path") ?? "/";
  redirect(`/api/auth/refresh?next=${encodeURIComponent(safeNextPath(path))}`);
}

export async function adminJson<T>(suffix: string): Promise<T> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) {
    return redirectToRefresh();
  }

  const path = suffix.replace(/^\//, "");
  if (path.length === 0 || path.includes("..") || path.startsWith("auth/login")) {
    throw new ConsoleRequestError(404, "NOT_FOUND", "Not found");
  }

  let res: Response;
  try {
    res = await fetch(`${apiInternalUrl()}/api/v1/admin/${path}`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    if (error instanceof ConsoleRequestError) throw error;
    throw new ConsoleRequestError(503, "API_UNREACHABLE", "Admin API is unreachable");
  }

  if (res.status === 401) {
    await redirectToRefresh();
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ConsoleRequestError(
      res.status,
      errorCode(json) ?? "UPSTREAM_ERROR",
      errorMessage(json) ?? "Request failed",
    );
  }
  return json as T;
}
