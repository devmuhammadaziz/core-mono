import type { Listing, ListingSearchParams, RoomCount } from "@core/shared-types";
import { SHOW_VERIFIED_BADGE } from "../constants";
import { toCard } from "../mock-data";

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function filterListings(
  listings: Listing[],
  params: ListingSearchParams = {}
): Listing[] {
  let items = listings.filter((item) => item.status === "ACTIVE");

  if (params.dealType) {
    items = items.filter((item) => item.dealType === params.dealType);
  }

  const cities = asArray(params.city);
  if (cities.length) {
    items = items.filter((item) => cities.includes(item.city));
  }

  const districts = asArray(params.district);
  if (districts.length) {
    items = items.filter((item) => districts.includes(item.district));
  }

  const rooms = asArray(params.rooms) as RoomCount[];
  if (rooms.length) {
    items = items.filter((item) => rooms.includes(item.rooms));
  }

  if (params.q?.trim()) {
    const q = params.q.trim().toLowerCase();
    items = items.filter((item) =>
      [item.title, item.address, item.complex, item.city, item.district]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  if (params.priceMin !== undefined) {
    items = items.filter((item) => item.price >= params.priceMin!);
  }
  if (params.priceMax !== undefined) {
    items = items.filter((item) => item.price <= params.priceMax!);
  }
  if (params.areaMin !== undefined) {
    items = items.filter((item) => item.area >= params.areaMin!);
  }
  if (params.areaMax !== undefined) {
    items = items.filter((item) => item.area <= params.areaMax!);
  }
  if (params.notFirstFloor) {
    items = items.filter((item) => item.floor > 1);
  }
  if (params.notLastFloor) {
    items = items.filter((item) => item.floor < item.floorsTotal);
  }
  if (params.furnished === true) {
    items = items.filter((item) => item.furnished !== "none");
  } else if (typeof params.furnished === "string") {
    items = items.filter((item) => item.furnished === params.furnished);
  }
  if (params.pets) {
    items = items.filter((item) => item.petsAllowed);
  }
  if (params.children) {
    items = items.filter((item) => item.childrenAllowed);
  }
  const buildingTypes = asArray(params.buildingType);
  if (buildingTypes.length) {
    items = items.filter((item) => buildingTypes.includes(item.buildingType));
  }
  if (SHOW_VERIFIED_BADGE && params.verified) {
    items = items.filter((item) => item.verified);
  }
  if (params.isNew) {
    items = items.filter((item) => item.isNew);
  }
  if (params.nearMetro) {
    items = items.filter((item) => item.nearMetro);
  }

  const sort = params.sort ?? "newest";
  items = [...items].sort((a, b) => {
    if (sort === "price_asc") return a.price - b.price;
    if (sort === "price_desc") return b.price - a.price;
    if (sort === "area_desc") return b.area - a.area;
    return (
      new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  });

  return items;
}

export function paginate(listings: Listing[], cursor?: string, limit = 12) {
  const start = cursor
    ? listings.findIndex((item) => item.id === cursor) + 1
    : 0;
  const slice = listings.slice(Math.max(0, start), Math.max(0, start) + limit);
  const last = slice[slice.length - 1];
  const nextCursor =
    last && start + limit < listings.length ? last.id : null;
  return {
    data: slice.map(toCard),
    nextCursor,
    total: listings.length,
  };
}
