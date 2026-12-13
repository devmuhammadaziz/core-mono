import type { FlowDraft, FlowStepId, WebListingPayload } from "@core/listing-flow";
import { isFlowStep, parseFlowDraft } from "@core/listing-flow";
import type { ListingCardView } from "./listing-map";
import { mapCard } from "./listing-map";
import { apiOrigin } from "./public-listings";
import { refreshAuth } from "./api-client";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function authed(path: string, init: RequestInit = {}, allowRefresh = true): Promise<Response> {
  const response = await fetch(`${apiOrigin()}${path}`, {
    ...init,
    credentials: "include",
    cache: "no-store",
    headers: {
      accept: "application/json",
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...init.headers,
    },
  });
  if (response.status === 401 && allowRefresh) {
    const refreshed = await refreshAuth();
    if (refreshed) return authed(path, init, false);
  }
  return response;
}

export async function hasUserSession(): Promise<boolean> {
  try {
    const response = await authed("/api/v1/auth/me");
    return response.ok;
  } catch {
    return false;
  }
}

export async function loadFavoriteCards(): Promise<ListingCardView[] | "unauthorized"> {
  try {
    const response = await authed("/api/v1/listings/favorites");
    if (response.status === 401) return "unauthorized";
    if (!response.ok) return [];
    const body: unknown = await response.json();
    if (!isRecord(body) || !Array.isArray(body.data)) return [];
    return body.data.map(mapCard).filter((item): item is ListingCardView => item !== null);
  } catch {
    return [];
  }
}

const listeners = new Set<() => void>();
let favoriteIds: Promise<Set<string>> | null = null;

export function onFavoritesChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitFavorites(): void {
  favoriteIds = null;
  for (const listener of listeners) listener();
}

export function loadFavoriteIds(): Promise<Set<string>> {
  if (!favoriteIds) {
    favoriteIds = authed("/api/v1/favorites")
      .then(async (response) => {
        if (!response.ok) return new Set<string>();
        const body: unknown = await response.json();
        if (!isRecord(body) || !Array.isArray(body.data)) return new Set<string>();
        return new Set(body.data.filter((item): item is string => typeof item === "string"));
      })
      .catch(() => new Set<string>());
  }
  return favoriteIds;
}

export async function toggleFavoriteApi(
  listingId: string,
): Promise<"added" | "removed" | "unauthorized" | "error"> {
  try {
    const response = await authed(`/api/v1/favorites/${encodeURIComponent(listingId)}`, { method: "POST" });
    if (response.status === 401) return "unauthorized";
    if (!response.ok) return "error";
    const body: unknown = await response.json();
    emitFavorites();
    if (isRecord(body) && isRecord(body.data) && body.data.favorited === false) return "removed";
    return "added";
  } catch {
    return "error";
  }
}

export async function readListingDraft(): Promise<{ draft: FlowDraft; step: FlowStepId } | null> {
  try {
    const response = await authed("/api/v1/drafts/listing");
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (!isRecord(body) || body.data === null || !isRecord(body.data)) return null;
    const step = isFlowStep(body.data.step) ? body.data.step : "dealType";
    return { draft: parseFlowDraft(body.data.data), step };
  } catch {
    return null;
  }
}

export async function writeListingDraft(draft: FlowDraft, step: FlowStepId): Promise<boolean> {
  try {
    const response = await authed("/api/v1/drafts/listing", {
      method: "PUT",
      body: JSON.stringify({ data: draft, step }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function createWebListing(
  body: WebListingPayload,
): Promise<{ ok: true; id: string; status: string } | { ok: false; status: number }> {
  try {
    const response = await authed("/api/v1/listings", {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!response.ok) return { ok: false, status: response.status };
    const payload: unknown = await response.json();
    if (!isRecord(payload) || !isRecord(payload.data) || typeof payload.data.id !== "string") {
      return { ok: false, status: 500 };
    }
    const status = typeof payload.data.status === "string" ? payload.data.status : "PENDING_REVIEW";
    return { ok: true, id: payload.data.id, status };
  } catch {
    return { ok: false, status: 0 };
  }
}

export async function sendSupport(reason: string, message: string): Promise<boolean> {
  try {
    const response = await authed("/api/v1/support/contact", {
      method: "POST",
      body: JSON.stringify({ reason: reason.slice(0, 120), message: message.slice(0, 1000) }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
