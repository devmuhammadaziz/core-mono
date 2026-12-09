"use client";

import { ConsoleRequestError, errorCode, errorMessage } from "@/lib/api-error";

let refreshFlight: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  if (!refreshFlight) {
    refreshFlight = fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { "X-Requested-With": "console" },
    })
      .then((res) => res.ok)
      .finally(() => {
        refreshFlight = null;
      });
  }
  return refreshFlight;
}

async function raw(path: string, init: RequestInit | undefined, retried: boolean): Promise<Response> {
  const headers = new Headers(init?.headers);
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    headers.set("X-Requested-With", "console");
  }
  if (init?.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const res = await fetch(`/api/bff/${path.replace(/^\//, "")}`, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });

  if (res.status === 401 && !retried && (await refreshSession())) {
    return raw(path, init, true);
  }
  return res;
}

export async function bffJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await raw(path, init, false);
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ConsoleRequestError(
      res.status,
      errorCode(json) ?? "REQUEST_FAILED",
      errorMessage(json) ?? "Request failed",
    );
  }
  return json as T;
}

export async function signOut(): Promise<void> {
  await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "same-origin",
    headers: { "X-Requested-With": "console" },
  });
  window.location.assign("/login");
}
