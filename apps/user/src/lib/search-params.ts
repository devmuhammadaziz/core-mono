import type {
  BuildingStructure,
  CityId,
  DealType,
  District,
  ListingSearchParams,
  ListingSort,
  RoomCount,
} from "@core/shared-types";

function multi(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const raw = Array.isArray(value) ? value.join(",") : value;
  return raw.split(",").map((v) => v.trim()).filter(Boolean);
}

export function parseSearchParams(
  input: Record<string, string | string[] | undefined>
): ListingSearchParams {
  const cities = multi(input.city).filter(Boolean) as CityId[];
  const districts = multi(input.district).filter(Boolean) as District[];
  const rooms = multi(input.rooms)
    .map(Number)
    .filter((n) => [0, 1, 2, 3, 4].includes(n)) as RoomCount[];
  const buildingType = multi(input.buildingType).filter(Boolean) as BuildingStructure[];

  const dealRaw = typeof input.dealType === "string" ? input.dealType : undefined;
  const dealType: DealType | undefined =
    dealRaw === "rent" || dealRaw === "sale" ? dealRaw : undefined;

  return {
    q: typeof input.q === "string" ? input.q : undefined,
    dealType,
    city: cities.length ? cities : undefined,
    district: districts.length ? districts : undefined,
    rooms: rooms.length ? rooms : undefined,
    priceMin: input.priceMin ? Number(input.priceMin) : undefined,
    priceMax: input.priceMax ? Number(input.priceMax) : undefined,
    areaMin: input.areaMin ? Number(input.areaMin) : undefined,
    areaMax: input.areaMax ? Number(input.areaMax) : undefined,
    notFirstFloor: input.notFirstFloor === "1",
    notLastFloor: input.notLastFloor === "1",
    furnished: input.furnished === "1" ? true : undefined,
    pets: input.pets === "1",
    children: input.children === "1",
    buildingType: buildingType.length ? buildingType : undefined,
    verified: input.verified === "1",
    isNew: input.isNew === "1" || input.new === "1",
    nearMetro: input.nearMetro === "1",
    sort: (typeof input.sort === "string"
      ? input.sort
      : "newest") as ListingSort,
    cursor: typeof input.cursor === "string" ? input.cursor : undefined,
  };
}

export function toQuery(params: ListingSearchParams): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.dealType) sp.set("dealType", params.dealType);
  if (params.city) {
    const c = Array.isArray(params.city) ? params.city : [params.city];
    if (c.length) sp.set("city", c.join(","));
  }
  if (params.district) {
    const d = Array.isArray(params.district) ? params.district : [params.district];
    if (d.length) sp.set("district", d.join(","));
  }
  if (params.rooms !== undefined) {
    const r = Array.isArray(params.rooms) ? params.rooms : [params.rooms];
    if (r.length) sp.set("rooms", r.join(","));
  }
  if (params.priceMin) sp.set("priceMin", String(params.priceMin));
  if (params.priceMax) sp.set("priceMax", String(params.priceMax));
  if (params.areaMin) sp.set("areaMin", String(params.areaMin));
  if (params.areaMax) sp.set("areaMax", String(params.areaMax));
  if (params.notFirstFloor) sp.set("notFirstFloor", "1");
  if (params.notLastFloor) sp.set("notLastFloor", "1");
  if (params.furnished) sp.set("furnished", "1");
  if (params.pets) sp.set("pets", "1");
  if (params.children) sp.set("children", "1");
  if (params.buildingType) {
    const b = Array.isArray(params.buildingType)
      ? params.buildingType
      : [params.buildingType];
    if (b.length) sp.set("buildingType", b.join(","));
  }
  if (params.verified) sp.set("verified", "1");
  if (params.isNew) sp.set("isNew", "1");
  if (params.nearMetro) sp.set("nearMetro", "1");
  if (params.sort && params.sort !== "newest") sp.set("sort", params.sort);
  return sp.toString();
}
