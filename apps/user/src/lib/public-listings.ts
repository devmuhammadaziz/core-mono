import type { DealType, ListingSearchParams } from "@core/shared-types";
import { mapCard, mapDetail, type DetailModel, type ListingCardView } from "./listing-map";

export type ListingsResult = {
  data: ListingCardView[];
  nextCursor: string | null;
  total: number;
};

const EMPTY: ListingsResult = { data: [], nextCursor: null, total: 0 };

export function apiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8000";
  return raw.replace(/\/$/, "");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function listingsQuery(params: ListingSearchParams = {}): string {
  const sp = new URLSearchParams();
  if (params.dealType) sp.set("dealType", params.dealType);
  const cities = params.city === undefined ? [] : Array.isArray(params.city) ? params.city : [params.city];
  for (const city of cities) sp.append("city", city);
  const districts =
    params.district === undefined ? [] : Array.isArray(params.district) ? params.district : [params.district];
  for (const district of districts) sp.append("district", district);
  const rooms = params.rooms === undefined ? [] : Array.isArray(params.rooms) ? params.rooms : [params.rooms];
  if (rooms.length) sp.set("rooms", rooms.join(","));
  if (params.priceMin) sp.set("priceMin", String(params.priceMin));
  if (params.priceMax) sp.set("priceMax", String(params.priceMax));
  if (params.furnished) sp.set("furnished", "1");
  if (params.pets) sp.set("pets", "1");
  if (params.nearMetro) sp.set("nearMetro", "1");
  if (params.isNew) sp.set("isNew", "1");
  if (params.cursor) sp.set("cursor", params.cursor);
  const limit = params.limit ? Math.min(Math.max(params.limit, 1), 24) : undefined;
  if (limit) sp.set("limit", String(limit));
  if (params.sort === "price_asc" || params.sort === "price_desc" || params.sort === "newest") {
    sp.set("sort", params.sort);
  }
  const query = sp.toString();
  return query ? `?${query}` : "";
}

function fetchInit(): RequestInit {
  const headers = { accept: "application/json" };
  if (typeof window === "undefined") {
    return {
      next: { revalidate: 60 },
      headers,
      signal: AbortSignal.timeout(2500),
    };
  }
  return {
    cache: "no-store",
    headers,
    signal: AbortSignal.timeout(8000),
  };
}

export async function loadListings(params: ListingSearchParams = {}): Promise<ListingsResult> {
  try {
    const response = await fetch(`${apiOrigin()}/api/v1/listings${listingsQuery(params)}`, fetchInit());
    if (!response.ok) return EMPTY;
    const body: unknown = await response.json();
    if (!isRecord(body) || !Array.isArray(body.data)) return EMPTY;
    return {
      data: body.data.map(mapCard).filter((item): item is ListingCardView => item !== null),
      nextCursor: typeof body.nextCursor === "string" ? body.nextCursor : null,
      total: typeof body.total === "number" ? body.total : 0,
    };
  } catch {
    return EMPTY;
  }
}

export async function loadListingCount(dealType?: DealType): Promise<number> {
  try {
    const query = dealType ? `?dealType=${dealType}` : "";
    const response = await fetch(`${apiOrigin()}/api/v1/listings/count${query}`, fetchInit());
    if (!response.ok) return 0;
    const body: unknown = await response.json();
    if (!isRecord(body) || !isRecord(body.data)) return 0;
    return typeof body.data.total === "number" ? body.data.total : 0;
  } catch {
    return 0;
  }
}

export type CityCountRow = { city: string; listingCount: number };
export type DistrictCountRow = { district: string; listingCount: number };

export async function loadCityStats(dealType?: DealType): Promise<CityCountRow[]> {
  try {
    const query = dealType ? `?dealType=${dealType}` : "";
    const response = await fetch(`${apiOrigin()}/api/v1/listings/city-stats${query}`, fetchInit());
    if (!response.ok) return [];
    const body: unknown = await response.json();
    if (!isRecord(body) || !Array.isArray(body.data)) return [];
    return body.data
      .map((row) => {
        if (!isRecord(row)) return null;
        const city = typeof row.city === "string" ? row.city : null;
        const listingCount = typeof row.listingCount === "number" ? row.listingCount : null;
        if (!city || listingCount === null) return null;
        return { city, listingCount };
      })
      .filter((row): row is CityCountRow => row !== null);
  } catch {
    return [];
  }
}

export async function loadDistrictStats(opts: {
  dealType?: DealType;
  cities?: string[];
}): Promise<DistrictCountRow[]> {
  try {
    const sp = new URLSearchParams();
    if (opts.dealType) sp.set("dealType", opts.dealType);
    for (const city of opts.cities ?? []) sp.append("city", city);
    const query = sp.toString() ? `?${sp.toString()}` : "";
    const response = await fetch(`${apiOrigin()}/api/v1/listings/district-stats${query}`, fetchInit());
    if (!response.ok) return [];
    const body: unknown = await response.json();
    if (!isRecord(body) || !Array.isArray(body.data)) return [];
    return body.data
      .map((row) => {
        if (!isRecord(row)) return null;
        const district = typeof row.district === "string" ? row.district : null;
        const listingCount = typeof row.listingCount === "number" ? row.listingCount : null;
        if (!district || listingCount === null) return null;
        return { district, listingCount };
      })
      .filter((row): row is DistrictCountRow => row !== null);
  } catch {
    return [];
  }
}

export async function loadListing(id: string): Promise<DetailModel | null> {
  try {
    const response = await fetch(`${apiOrigin()}/api/v1/listings/${encodeURIComponent(id)}`, fetchInit());
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (!isRecord(body)) return null;
    return mapDetail(body.data);
  } catch {
    return null;
  }
}
