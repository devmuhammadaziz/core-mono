import { z } from "zod";
import type { AdminUserDTO } from "@core/shared-types";
import { ConsoleRequestError } from "@/lib/api-error";

const adminUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  role: z.enum(["owner", "admin", "moderator", "analyst"]),
  telegramId: z.number().optional(),
  mustChangePassword: z.boolean(),
  disabled: z.boolean(),
  lastLoginAt: z.string().optional(),
  createdAt: z.string(),
});

const issuedSchema = z.object({
  data: z.object({
    accessToken: z.string().min(20),
    refreshToken: z.string().min(20),
    mustChangePassword: z.boolean(),
    user: adminUserSchema,
  }),
});

const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type IssuedSession = {
  accessToken: string;
  refreshToken: string;
  mustChangePassword: boolean;
  user: AdminUserDTO;
};

export type AuthFailure = {
  ok: false;
  status: number;
  body: { error: { code: string; message: string } };
};

export function apiInternalUrl(): string {
  const raw = process.env.API_INTERNAL_URL;
  if (!raw) {
    throw new ConsoleRequestError(500, "MISCONFIGURED", "Console is not configured");
  }
  return raw.replace(/\/$/, "");
}

export function publicSession(session: IssuedSession): {
  mustChangePassword: boolean;
  user: AdminUserDTO;
} {
  return { mustChangePassword: session.mustChangePassword, user: session.user };
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function failure(status: number, code: string, message: string): AuthFailure {
  return { ok: false, status, body: { error: { code, message } } };
}

function fromUpstream(status: number, json: unknown): AuthFailure {
  const parsed = errorSchema.safeParse(json);
  if (parsed.success) {
    return { ok: false, status, body: parsed.data };
  }
  if (status === 429) return failure(status, "RATE_LIMITED", "Too many attempts. Try again shortly.");
  if (status === 401) return failure(status, "UNAUTHORIZED", "Invalid username or password");
  return failure(status, "UPSTREAM_ERROR", "Admin API request failed");
}

export async function loginUpstream(username: string, password: string): Promise<
  { ok: true; session: IssuedSession } | AuthFailure
> {
  return postIssued("login", { username, password });
}

export async function refreshUpstream(refreshToken: string): Promise<
  { ok: true; session: IssuedSession } | AuthFailure
> {
  return postIssued("refresh", { refreshToken });
}

export async function logoutUpstream(accessToken?: string, refreshToken?: string): Promise<void> {
  const headers = new Headers({
    Accept: "application/json",
    "Content-Type": "application/json",
  });
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const body: Record<string, string> = {};
  if (refreshToken) body.refreshToken = refreshToken;
  try {
    await fetch(`${apiInternalUrl()}/api/v1/admin/auth/logout`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return;
  }
}

async function postIssued(
  action: "login" | "refresh",
  body: Record<string, string>,
): Promise<{ ok: true; session: IssuedSession } | AuthFailure> {
  let res: Response;
  try {
    res = await fetch(`${apiInternalUrl()}/api/v1/admin/auth/${action}`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    if (error instanceof ConsoleRequestError) {
      return failure(error.status, error.code, error.message);
    }
    return failure(503, "API_UNREACHABLE", "Admin API is unreachable");
  }

  const json = await readJson(res);
  if (!res.ok) return fromUpstream(res.status, json);
  const parsed = issuedSchema.safeParse(json);
  if (!parsed.success) {
    return failure(502, "BAD_RESPONSE", "Unexpected response from admin API");
  }
  return { ok: true, session: parsed.data.data };
}
