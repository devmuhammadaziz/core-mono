import type {
  CityId,
  CityStat,
  DistrictStat,
  Listing,
  ListingSearchParams,
  ListingsPage,
} from "@core/shared-types";
import { CITIES, DISTRICTS_BY_CITY, PAGE_SIZE } from "./constants";
import { districtPhoto, heroPhoto, SEED_LISTINGS, toCard } from "./mock-data";
import { filterListings, paginate } from "./mock-db/filters";

export type ListingCardView = ReturnType<typeof toCard>;

export function getHeroPhoto() {
  return heroPhoto();
}

export async function getFreshListings(limit = 8): Promise<ListingCardView[]> {
  return filterListings(SEED_LISTINGS, { sort: "newest" })
    .slice(0, limit)
    .map(toCard);
}

export async function getPopularDistricts(): Promise<DistrictStat[]> {
  const active = SEED_LISTINGS.filter((l) => l.status === "ACTIVE");
  const districts = DISTRICTS_BY_CITY.astana;
  return districts.map((district, index) => ({
    city: "astana" as CityId,
    district,
    listingCount: active.filter((l) => l.city === "astana" && l.district === district).length,
    photo: districtPhoto(district, index),
  }));
}

export async function getPopularCities(): Promise<CityStat[]> {
  const active = SEED_LISTINGS.filter((l) => l.status === "ACTIVE");
  return CITIES.map((city, index) => ({
    city,
    listingCount: active.filter((l) => l.city === city).length,
    photo: districtPhoto(DISTRICTS_BY_CITY[city][0] ?? "esil", index),
  })).sort((a, b) => b.listingCount - a.listingCount);
}

export async function searchListings(
  params: ListingSearchParams = {}
): Promise<ListingsPage> {
  const filtered = filterListings(SEED_LISTINGS, params);
  return paginate(filtered, params.cursor, params.limit ?? PAGE_SIZE);
}

export async function countListings(
  params: ListingSearchParams = {}
): Promise<number> {
  return filterListings(SEED_LISTINGS, params).length;
}

export async function getListingById(id: string): Promise<Listing | null> {
  return SEED_LISTINGS.find((item) => item.id === id) ?? null;
}

export async function getSimilarListings(
  id: string,
  limit = 4
): Promise<ListingCardView[]> {
  const current = await getListingById(id);
  if (!current) return [];
  return filterListings(SEED_LISTINGS, {
    dealType: current.dealType,
    city: current.city,
    district: current.district,
    sort: "newest",
  })
    .filter((item) => item.id !== id)
    .slice(0, limit)
    .map(toCard);
}

export function isNewToday(iso: string): boolean {
  const created = new Date(iso);
  const now = new Date();
  return (
    created.getFullYear() === now.getFullYear() &&
    created.getMonth() === now.getMonth() &&
    created.getDate() === now.getDate()
  );
}
