const DEFAULT_API_URL = "http://localhost:8000";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export type ApiMethod = "GET" | "POST" | "PATCH" | "DELETE";

export type ApiRequest = {
  method?: ApiMethod;
  body?: unknown;
  cookie?: string;
  skipRefresh?: boolean;
  signal?: AbortSignal;
};

type ErrorPayload = {
  error?: { code?: string; message?: string };
};

let clientRefresh: Promise<boolean> | null = null;

export function apiBase(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_API_URL;
  return raw.replace(/\/$/, "");
}

function parseJson(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function errorFrom(status: number, payload: unknown): ApiError {
  const body = payload as ErrorPayload | null;
  const code = body?.error?.code || "REQUEST_FAILED";
  const message = body?.error?.message || "Request failed";
  return new ApiError(status, code, message);
}

function isRefreshPath(path: string): boolean {
  return path.includes("/auth/refresh") || path.includes("/auth/logout");
}

async function refreshSession(): Promise<boolean> {
  const response = await fetch(`${apiBase()}/api/v1/auth/refresh`, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "X-Requested-With": "fetch",
    },
  });
  return response.ok;
}

function refreshOnce(): Promise<boolean> {
  if (!clientRefresh) {
    clientRefresh = refreshSession().finally(() => {
      clientRefresh = null;
    });
  }
  return clientRefresh;
}

export function refreshAuth(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  return refreshOnce();
}

export async function apiFetch<T>(path: string, request: ApiRequest = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Requested-With": "fetch",
  };
  if (request.body !== undefined) headers["Content-Type"] = "application/json";
  if (request.cookie) headers.Cookie = request.cookie;

  const response = await fetch(`${apiBase()}${path.startsWith("/") ? path : `/${path}`}`, {
    method: request.method ?? (request.body !== undefined ? "POST" : "GET"),
    credentials: "include",
    cache: "no-store",
    headers,
    body: request.body !== undefined ? JSON.stringify(request.body) : undefined,
    signal: request.signal,
  });

  const canRefresh =
    response.status === 401 &&
    !request.skipRefresh &&
    !request.cookie &&
    typeof window !== "undefined" &&
    !isRefreshPath(path);

  if (canRefresh) {
    const refreshed = await refreshOnce();
    if (refreshed) {
      return apiFetch<T>(path, { ...request, skipRefresh: true });
    }
  }

  const payload = parseJson(await response.text());
  if (!response.ok) throw errorFrom(response.status, payload);
  return payload as T;
}

export function apiGet<T>(path: string, request?: Omit<ApiRequest, "method" | "body">): Promise<T> {
  return apiFetch<T>(path, { ...request, method: "GET" });
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  request?: Omit<ApiRequest, "method" | "body">,
): Promise<T> {
  return apiFetch<T>(path, { ...request, method: "POST", body });
}

export function apiPatch<T>(
  path: string,
  body?: unknown,
  request?: Omit<ApiRequest, "method" | "body">,
): Promise<T> {
  return apiFetch<T>(path, { ...request, method: "PATCH", body });
}

export function apiDelete<T>(
  path: string,
  request?: Omit<ApiRequest, "method" | "body">,
): Promise<T> {
  return apiFetch<T>(path, { ...request, method: "DELETE" });
}
