import type { AdminUserStats, AdminUsersPage } from "@core/shared-types";

function apiBaseUrl(): string {
  return (
    process.env.CONSOLE_API_URL ??
    process.env.API_BASE_URL ??
    "http://localhost:8000"
  );
}

function adminHeaders(): HeadersInit {
  const key = process.env.CONSOLE_ADMIN_API_KEY;
  if (!key) {
    throw new Error("CONSOLE_ADMIN_API_KEY is not configured");
  }
  return {
    Accept: "application/json",
    "x-admin-key": key,
  };
}

async function readApiError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    return body.error?.message ?? `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

export async function fetchAdminUserStats(): Promise<AdminUserStats> {
  const res = await fetch(`${apiBaseUrl()}/api/v1/admin/users/stats`, {
    headers: adminHeaders(),
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    throw new Error(await readApiError(res));
  }
  const json = (await res.json()) as { data: AdminUserStats };
  return json.data;
}

export async function fetchAdminUsers(input: {
  q?: string;
  cursor?: string;
  limit?: number;
}): Promise<AdminUsersPage> {
  const url = new URL(`${apiBaseUrl()}/api/v1/admin/users`);
  if (input.q?.trim()) {
    url.searchParams.set("q", input.q.trim());
  }
  if (input.cursor) {
    url.searchParams.set("cursor", input.cursor);
  }
  url.searchParams.set("limit", String(input.limit ?? 20));

  const res = await fetch(url.toString(), {
    headers: adminHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await readApiError(res));
  }
  return (await res.json()) as AdminUsersPage;
}