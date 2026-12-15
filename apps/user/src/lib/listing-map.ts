import type {
  AmenityKey,
  CityId,
  ConditionLevel,
  DealType,
  District,
  FurnishLevel,
} from "@core/shared-types";
import { CITIES, DISTRICTS_BY_CITY } from "@core/shared-types";
import { cityPoint } from "./city-photos";

export type ListingCardView = {
  id: string;
  title: string;
  dealType: DealType;
  price: number;
  city: CityId;
  district: District;
  address: string;
  complex: string;
  rooms?: number;
  area?: number;
  floor?: number;
  floorsTotal?: number;
  coverPhoto?: string;
  blurDataUrl?: string;
  photoCount: number;
  verified: boolean;
  furnished: FurnishLevel;
  petsAllowed: boolean;
  isNew: boolean;
  createdAt: string;
  publishedAt: string;
};

export type DetailModel = Omit<ListingCardView, "furnished"> & {
  furnished?: FurnishLevel;
  description: string;
  deposit: number;
  photos: string[];
  contactPhone: string;
  lat: number;
  lng: number;
  kitchenArea?: number;
  buildingType?: "monolith" | "brick" | "panel" | "other";
  yearBuilt?: number;
  ceilingHeight?: number;
  condition?: ConditionLevel;
  amenities: AmenityKey[];
  utilitiesIncluded?: boolean;
  minTermMonths?: number;
  availableFrom?: string;
  ownerName: string;
  telegramUsername?: string;
};

const AMENITIES: readonly AmenityKey[] = [
  "internet",
  "parking",
  "balcony",
  "concierge",
  "elevator",
  "security",
  "playground",
  "ac",
  "washing_machine",
  "dishwasher",
  "near_metro",
];

const DISTRICT_IDS = new Set<string>(Object.values(DISTRICTS_BY_CITY).flat());

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asCity(value: unknown): CityId {
  return typeof value === "string" && (CITIES as readonly string[]).includes(value)
    ? (value as CityId)
    : "astana";
}

function asDistrict(value: unknown): District {
  return typeof value === "string" && DISTRICT_IDS.has(value) ? (value as District) : "other";
}

function asDeal(value: unknown): DealType {
  return value === "sale" ? "sale" : "rent";
}

function asFurnished(value: unknown): FurnishLevel {
  if (value === "full" || value === "partial" || value === "none") return value;
  if (value === "yes") return "full";
  return "none";
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function apiOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8000";
  return raw.replace(/\/$/, "");
}

function mediaBaseOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function publicPhoto(url: unknown): string | null {
  if (typeof url !== "string" || !url) return null;
  if (url.startsWith("data:")) return null;
  if (url.includes("/admin/media/")) {
    return `${apiOrigin()}${url.replace("/api/v1/admin/media/", "/api/v1/media/")}`;
  }
  if (url.startsWith("/api/v1/media/")) return `${apiOrigin()}${url}`;
  if (url.startsWith("/")) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    try {
      const origin = new URL(url).origin;
      const mediaOrigin = mediaBaseOrigin();
      if (origin === apiOrigin() || (mediaOrigin && origin === mediaOrigin)) return url;
      // Allow any https CDN host configured via media base (custom domains / r2.dev)
      if (mediaOrigin && url.startsWith(mediaOrigin)) return url;
      if (!mediaOrigin && origin.includes(".r2.dev")) return url;
    } catch {
      return null;
    }
  }
  return null;
}

function amenityList(value: unknown): AmenityKey[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is AmenityKey =>
    typeof item === "string" && (AMENITIES as readonly string[]).includes(item),
  );
}

export function mapCard(raw: unknown): ListingCardView | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.title !== "string") return null;
  const coverPhoto = publicPhoto(raw.coverPhoto);
  if (!coverPhoto) return null;
  const city = asCity(raw.city);
  const rooms = num(raw.rooms);
  const area = num(raw.area);
  const floor = num(raw.floor);
  const floorsTotal = num(raw.floorsTotal);
  const createdAt = typeof raw.createdAt === "string" ? raw.createdAt : new Date(0).toISOString();
  return {
    id: raw.id,
    title: raw.title,
    dealType: asDeal(raw.dealType),
    price: num(raw.price) ?? 0,
    city,
    district: asDistrict(raw.district),
    address: typeof raw.address === "string" ? raw.address : "",
    complex: typeof raw.complex === "string" ? raw.complex : "",
    ...(rooms !== undefined ? { rooms } : {}),
    ...(area !== undefined ? { area } : {}),
    ...(floor !== undefined ? { floor } : {}),
    ...(floorsTotal !== undefined ? { floorsTotal } : {}),
    coverPhoto,
    ...(typeof raw.blurDataUrl === "string" ? { blurDataUrl: raw.blurDataUrl } : {}),
    photoCount: num(raw.photoCount) ?? 0,
    verified: false,
    furnished: asFurnished(raw.furnished),
    petsAllowed: raw.petsAllowed === true,
    isNew: raw.isNew === true,
    createdAt,
    publishedAt: typeof raw.publishedAt === "string" ? raw.publishedAt : createdAt,
  };
}

function buildingOf(value: unknown): DetailModel["buildingType"] | undefined {
  if (value === "monolith" || value === "brick" || value === "panel" || value === "other") return value;
  return undefined;
}

function conditionOf(value: unknown): ConditionLevel | undefined {
  if (value === "euro") return "euro-renovation";
  if (value === "euro-renovation" || value === "good" || value === "cosmetic") return value;
  return undefined;
}

export function mapDetail(raw: unknown): DetailModel | null {
  const card = mapCard(raw);
  if (!card || !isRecord(raw)) return null;
  const details = isRecord(raw.details) ? raw.details : {};
  const photosRaw = Array.isArray(raw.photos) ? raw.photos : [];
  const photos = photosRaw
    .map((item) => publicPhoto(item))
    .filter((item): item is string => Boolean(item));
  if (!photos.length && !card.coverPhoto) return null;
  const furnishedSource = raw.furnished ?? details.furnished;
  const point = cityPoint(card.city);
  const year = num(details.year_built);
  const ceiling = num(details.ceiling_height);
  const kitchen = num(details.kitchen_area);
  const minTermRaw = details.min_term;
  const minTerm =
    typeof minTermRaw === "number"
      ? minTermRaw
      : typeof minTermRaw === "string" && /^\d+$/.test(minTermRaw)
        ? Number(minTermRaw)
        : undefined;
  const available = typeof details.available_from === "string" ? details.available_from : undefined;
  const utilities =
    typeof details.utilities_included === "boolean"
      ? details.utilities_included
      : details.utilities_included === "yes"
        ? true
        : details.utilities_included === "no"
          ? false
          : undefined;

  return {
    ...card,
    ...(furnishedSource === undefined ? { furnished: undefined } : { furnished: asFurnished(furnishedSource) }),
    description: typeof raw.description === "string" ? raw.description : "",
    deposit: num(raw.deposit) ?? 0,
    photos: photos.length ? photos : card.coverPhoto ? [card.coverPhoto] : [],
    contactPhone: typeof raw.contactPhoneMasked === "string" ? raw.contactPhoneMasked : "",
    lat: point.lat,
    lng: point.lng,
    ...(kitchen !== undefined ? { kitchenArea: kitchen } : {}),
    ...(buildingOf(details.building_type) ? { buildingType: buildingOf(details.building_type) } : {}),
    ...(year !== undefined ? { yearBuilt: year } : {}),
    ...(ceiling !== undefined ? { ceilingHeight: ceiling } : {}),
    ...(conditionOf(details.condition) ? { condition: conditionOf(details.condition) } : {}),
    amenities: amenityList(details.amenities),
    ...(utilities !== undefined ? { utilitiesIncluded: utilities } : {}),
    ...(minTerm !== undefined ? { minTermMonths: minTerm } : {}),
    ...(available ? { availableFrom: available } : {}),
    ownerName: "",
  };
}
