import { unstable_cache } from "next/cache";
import type { CityId, CityStat, DealType, ListingSearchParams } from "@core/shared-types";
import { CITIES } from "@core/shared-types";
import { cityTile, HERO_PHOTO } from "./city-photos";
import type { DetailModel, ListingCardView } from "./listing-map";
import {
  loadCityStats,
  loadListing,
  loadListingCount,
  loadListings,
  type ListingsResult,
} from "./public-listings";

export type { ListingCardView, DetailModel };

export function getHeroPhoto(): string {
  return HERO_PHOTO;
}

export async function getFreshListings(limit = 8): Promise<ListingCardView[]> {
  return unstable_cache(
    async () => {
      const page = await loadListings({ sort: "newest", limit });
      return page.data;
    },
    ["fresh-listings", String(limit)],
    { revalidate: 60, tags: ["listings"] },
  )();
}

function isCityId(value: string): value is CityId {
  return (CITIES as readonly string[]).includes(value);
}

async function popularCitiesUncached(dealType?: DealType): Promise<CityStat[]> {
  const rows = await loadCityStats(dealType);
  const byCity = new Map(rows.map((row) => [row.city, row.listingCount]));
  return CITIES.map((city) => ({
    city,
    listingCount: byCity.get(city) ?? 0,
    photo: cityTile(city),
  }))
    .filter((row) => isCityId(row.city))
    .sort((a, b) => b.listingCount - a.listingCount);
}

export async function getPopularCities(dealType?: DealType): Promise<CityStat[]> {
  const key = dealType ?? "all";
  return unstable_cache(() => popularCitiesUncached(dealType), ["popular-cities", key], {
    revalidate: 60,
    tags: ["listings", "city-stats"],
  })();
}

export async function getActiveListingCount(dealType?: DealType): Promise<number> {
  const key = dealType ?? "all";
  return unstable_cache(() => loadListingCount(dealType), ["listing-count", key], {
    revalidate: 60,
    tags: ["listings"],
  })();
}

export async function searchListings(params: ListingSearchParams = {}): Promise<ListingsResult> {
  return loadListings(params);
}

export async function getListingById(id: string): Promise<DetailModel | null> {
  return loadListing(id);
}

export async function getSimilarListings(id: string, limit = 4): Promise<ListingCardView[]> {
  const current = await getListingById(id);
  if (!current) return [];
  const page = await loadListings({
    dealType: current.dealType,
    city: current.city,
    district: current.district,
    sort: "newest",
    limit: Math.min(limit + 1, 24),
  });
  return page.data.filter((item) => item.id !== id).slice(0, limit);
}

export function cityCountRecord(cities: CityStat[]): Partial<Record<CityId, number>> {
  const record: Partial<Record<CityId, number>> = {};
  for (const city of cities) record[city.city] = city.listingCount;
  return record;
}
