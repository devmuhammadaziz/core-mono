import type { BotOwnerType, BotPropertyType, CityId, DealType, District } from "@core/shared-types";
import { isValidCityDistrict } from "@core/shared-types";
import {
  MAX_PHOTOS,
  districtsFor,
  isCityId,
  isDealType,
  isOwnerType,
  isPropertyType,
  ownerTypesForDeal,
  propertyTypesForDeal,
} from "./options";
import {
  cleanDescription,
  cleanText,
  inRange,
  normalizePhone,
  validateFloorLeTotal,
  validateKitchenLtTotal,
} from "./validators";

export const WIZARD_STEPS = [
  "dealType",
  "propertyType",
  "ownerType",
  "location",
  "details",
  "terms",
  "photos",
  "phone",
  "description",
] as const;

export type FlowStepId = (typeof WIZARD_STEPS)[number];

export type FlowErrorCode =
  | "choice"
  | "district"
  | "address"
  | "area"
  | "kitchen"
  | "floor"
  | "price"
  | "photos"
  | "phone"
  | "description"
  | "details"
  | "terms";

export type FlowDraft = {
  dealType?: DealType;
  propertyType?: BotPropertyType;
  ownerType?: BotOwnerType;
  city?: CityId;
  district?: District;
  address?: string;
  complex?: string;
  details: Record<string, unknown>;
  price?: number;
  deposit?: number;
  photos: DraftPhoto[];
  contactPhone?: string;
  whatsapp?: boolean;
  description?: string;
};

export type DraftPhoto = {
  mediaId: string;
  previewUrl: string;
};

export type WebListingPayload = {
  dealType: DealType;
  propertyType: string;
  ownerType: string;
  city: string;
  district: string;
  address: string;
  complex?: string;
  price: number;
  deposit?: number;
  description?: string;
  contactPhone: string;
  whatsapp?: boolean;
  details: Record<string, unknown>;
  mediaIds: string[];
  photos: Array<{ mediaId: string }>;
};

export function emptyFlowDraft(): FlowDraft {
  return { photos: [], whatsapp: false, details: {} };
}

export function isFlowStep(value: unknown): value is FlowStepId {
  return typeof value === "string" && (WIZARD_STEPS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim().replace(",", ".");
    if (!trimmed || trimmed.endsWith(".")) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function coerceDetailValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return value;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : value;
}

function coerceDetails(details: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    next[key] = coerceDetailValue(value);
  }
  return next;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function detailNum(draft: FlowDraft, key: string): number | undefined {
  return num(draft.details[key]);
}

export function detailStr(draft: FlowDraft, key: string): string | undefined {
  return str(draft.details[key]);
}

export function detailList(draft: FlowDraft, key: string): string[] {
  const value = draft.details[key];
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function parseFlowDraft(value: unknown): FlowDraft {
  const draft = emptyFlowDraft();
  if (!isRecord(value)) return draft;
  if (typeof value.dealType === "string" && isDealType(value.dealType)) draft.dealType = value.dealType;
  if (typeof value.propertyType === "string" && isPropertyType(value.propertyType)) {
    draft.propertyType = value.propertyType;
  }
  if (typeof value.ownerType === "string" && isOwnerType(value.ownerType)) draft.ownerType = value.ownerType;
  if (typeof value.city === "string" && isCityId(value.city)) draft.city = value.city;
  if (typeof value.district === "string") draft.district = value.district as District;
  if (typeof value.address === "string") draft.address = value.address.slice(0, 200);
  if (typeof value.complex === "string") draft.complex = value.complex.slice(0, 120);
  draft.price = num(value.price);
  draft.deposit = num(value.deposit);
  if (typeof value.contactPhone === "string") draft.contactPhone = value.contactPhone.slice(0, 20);
  if (typeof value.whatsapp === "boolean") draft.whatsapp = value.whatsapp;
  if (typeof value.description === "string") draft.description = value.description.slice(0, 600);
  if (Array.isArray(value.photos)) {
    draft.photos = value.photos
      .flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const row = item as Record<string, unknown>;
        if (typeof row.mediaId !== "string" || typeof row.previewUrl !== "string") return [];
        return [{ mediaId: row.mediaId, previewUrl: row.previewUrl }];
      })
      .slice(0, MAX_PHOTOS);
  }
  if (isRecord(value.details)) {
    draft.details = { ...value.details };
  } else {
    // migrate legacy flat fields
    const rooms = num(value.rooms);
    const area = num(value.area);
    const kitchenArea = num(value.kitchenArea);
    const floor = num(value.floor);
    const floorsTotal = num(value.floorsTotal);
    if (rooms !== undefined) draft.details.rooms = rooms;
    if (area !== undefined) draft.details.area_total = area;
    if (kitchenArea !== undefined) draft.details.kitchen_area = kitchenArea;
    if (floor !== undefined) draft.details.floor = floor;
    if (floorsTotal !== undefined) draft.details.floors_total = floorsTotal;
  }
  if (draft.city && draft.district && !isValidCityDistrict(draft.city, draft.district)) {
    draft.district = undefined;
  }
  return draft;
}

function priceMax(deal: DealType | undefined): number {
  return deal === "sale" ? 10_000_000_000 : 500_000_000;
}

function requireChoice(value: unknown): boolean {
  return typeof value === "string" && value.length > 0;
}

function validateDetails(draft: FlowDraft): FlowErrorCode | null {
  const prop = draft.propertyType;
  const deal = draft.dealType;
  if (!prop || !deal) return "choice";
  const d = draft.details;

  if (prop === "apartment") {
    if (num(d.rooms) === undefined || !Number.isInteger(num(d.rooms)) || !inRange(num(d.rooms)!, 0, 5)) {
      return "details";
    }
    if (num(d.area_total) === undefined || !inRange(num(d.area_total)!, 5, 50_000)) return "area";
    if (num(d.kitchen_area) !== undefined && num(d.kitchen_area)! > 0) {
      if (!inRange(num(d.kitchen_area)!, 1, 500)) return "kitchen";
      if (!validateKitchenLtTotal(num(d.kitchen_area)!, num(d.area_total)!).ok) return "kitchen";
    }
    if (num(d.floor) === undefined || !Number.isInteger(num(d.floor)) || !inRange(num(d.floor)!, 0, 60)) {
      return "floor";
    }
    if (
      num(d.floors_total) === undefined ||
      !Number.isInteger(num(d.floors_total)) ||
      !inRange(num(d.floors_total)!, 1, 60)
    ) {
      return "floor";
    }
    if (!validateFloorLeTotal(num(d.floor)!, num(d.floors_total)!).ok) return "floor";
    if (!requireChoice(d.building_type)) return "details";
    if (!requireChoice(d.condition)) return "details";
    if (!requireChoice(d.furnished)) return "details";
  }

  if (prop === "house") {
    if (num(d.rooms_count) === undefined || !Number.isInteger(num(d.rooms_count)) || !inRange(num(d.rooms_count)!, 1, 30)) {
      return "details";
    }
    if (num(d.house_area) === undefined || !inRange(num(d.house_area)!, 10, 50_000)) return "area";
    if (num(d.land_area) === undefined || !inRange(num(d.land_area)!, 0.01, 1_000_000)) return "area";
    if (!requireChoice(d.floors_count)) return "details";
    if (!requireChoice(d.wall_material)) return "details";
    if (!requireChoice(d.bathrooms)) return "details";
    if (!requireChoice(d.heating)) return "details";
    if (!Array.isArray(d.communications) || d.communications.length < 1) return "details";
    if (!requireChoice(d.condition)) return "details";
    if (deal === "rent" && !requireChoice(d.furnished)) return "details";
  }

  if (prop === "room") {
    if (num(d.room_area) === undefined || !inRange(num(d.room_area)!, 3, 500)) return "area";
    if (!requireChoice(d.apartment_rooms)) return "details";
    if (num(d.roommates) === undefined || !Number.isInteger(num(d.roommates)) || !inRange(num(d.roommates)!, 0, 20)) {
      return "details";
    }
    if (!requireChoice(d.audience)) return "details";
    if (num(d.floor) === undefined || !Number.isInteger(num(d.floor)) || !inRange(num(d.floor)!, 0, 60)) {
      return "floor";
    }
    if (
      num(d.floors_total) === undefined ||
      !Number.isInteger(num(d.floors_total)) ||
      !inRange(num(d.floors_total)!, 1, 60)
    ) {
      return "floor";
    }
    if (!validateFloorLeTotal(num(d.floor)!, num(d.floors_total)!).ok) return "floor";
    if (!requireChoice(d.condition)) return "details";
    if (!requireChoice(d.furnished)) return "details";
  }

  if (prop === "commercial") {
    if (!requireChoice(d.commercial_type)) return "details";
    if (num(d.area_total) === undefined || !inRange(num(d.area_total)!, 5, 50_000)) return "area";
    if (num(d.floor) === undefined || !Number.isInteger(num(d.floor)) || !inRange(num(d.floor)!, 0, 60)) {
      return "floor";
    }
    if (!requireChoice(d.separate_entrance)) return "details";
    if (!requireChoice(d.condition)) return "details";
  }

  if (prop === "land") {
    if (num(d.land_area) === undefined || !inRange(num(d.land_area)!, 0.01, 10_000)) return "area";
    if (!requireChoice(d.land_purpose)) return "details";
    if (!requireChoice(d.land_act)) return "details";
    if (!requireChoice(d.fenced)) return "details";
  }

  return null;
}

function validateTerms(draft: FlowDraft): FlowErrorCode | null {
  const deal = draft.dealType;
  const prop = draft.propertyType;
  if (!deal || !prop) return "choice";
  if (draft.price === undefined || !inRange(draft.price, 1, priceMax(deal)) || !Number.isInteger(draft.price)) {
    return "price";
  }
  const d = draft.details;
  if (deal === "rent") {
    if (draft.deposit !== undefined && draft.deposit > 0) {
      if (!inRange(draft.deposit, 0, 500_000_000) || !Number.isInteger(draft.deposit)) return "price";
    }
    if (!requireChoice(d.min_term)) return "terms";
    if (!requireChoice(d.utilities_included)) return "terms";
    if (prop !== "commercial" && prop !== "room" && !requireChoice(d.pets)) return "terms";
    if ((prop === "apartment" || prop === "house") && !requireChoice(d.children)) return "terms";
    if (typeof d.available_from !== "string" || !d.available_from) return "terms";
  } else {
    if (!requireChoice(d.bargain)) return "terms";
    if (prop !== "land" && !requireChoice(d.documents)) return "terms";
    if (!requireChoice(d.encumbrance)) return "terms";
    if ((prop === "apartment" || prop === "house") && !requireChoice(d.mortgage)) return "terms";
  }
  return null;
}

export function validateStep(step: FlowStepId, draft: FlowDraft): FlowErrorCode | null {
  if (step === "dealType") {
    return draft.dealType ? null : "choice";
  }
  if (step === "propertyType") {
    if (!draft.propertyType || !draft.dealType) return "choice";
    return propertyTypesForDeal(draft.dealType).includes(draft.propertyType) ? null : "choice";
  }
  if (step === "ownerType") {
    if (!draft.ownerType || !draft.dealType) return "choice";
    return ownerTypesForDeal(draft.dealType).includes(draft.ownerType) ? null : "choice";
  }
  if (step === "location") {
    if (!draft.city || !draft.district) return "district";
    if (!isValidCityDistrict(draft.city, draft.district)) return "district";
    const address = cleanText(draft.address ?? "", 5, 200);
    if (!address.ok) return "address";
    if (draft.complex && draft.complex.trim()) {
      const complex = cleanText(draft.complex, 2, 120);
      if (!complex.ok) return "address";
    }
    return null;
  }
  if (step === "details") return validateDetails(draft);
  if (step === "terms") return validateTerms(draft);
  if (step === "photos") {
    if (draft.photos.length < 1 || draft.photos.length > MAX_PHOTOS) return "photos";
    return null;
  }
  if (step === "phone") {
    return normalizePhone(draft.contactPhone ?? "").ok ? null : "phone";
  }
  if (step === "description") {
    const text = draft.description?.trim() ?? "";
    if (!text) return null;
    return cleanDescription(text).ok ? null : "description";
  }
  return null;
}

export function buildListingPayload(
  draft: FlowDraft,
): { ok: true; body: WebListingPayload } | { ok: false; code: FlowErrorCode } {
  for (const step of WIZARD_STEPS) {
    const error = validateStep(step, draft);
    if (error) return { ok: false, code: error };
  }
  const address = cleanText(draft.address ?? "", 5, 200);
  const phone = normalizePhone(draft.contactPhone ?? "");
  if (!address.ok || !phone.ok || !draft.dealType || !draft.propertyType || !draft.ownerType) {
    return { ok: false, code: "choice" };
  }
  if (!draft.city || !draft.district || draft.price === undefined) {
    return { ok: false, code: "price" };
  }

  const description = draft.description?.trim() ? cleanDescription(draft.description) : null;
  const complex = draft.complex?.trim() ? cleanText(draft.complex, 2, 120) : null;

  const body: WebListingPayload = {
    dealType: draft.dealType,
    propertyType: draft.propertyType,
    ownerType: draft.ownerType,
    city: draft.city,
    district: draft.district,
    address: address.value,
    price: draft.price,
    contactPhone: phone.value,
    whatsapp: Boolean(draft.whatsapp),
    details: coerceDetails(draft.details),
    mediaIds: draft.photos.slice(0, MAX_PHOTOS).map((photo) => photo.mediaId),
    photos: draft.photos.slice(0, MAX_PHOTOS).map((photo) => ({ mediaId: photo.mediaId })),
  };
  if (draft.dealType === "rent" && draft.deposit && draft.deposit > 0) body.deposit = draft.deposit;
  if (description?.ok) body.description = description.value;
  if (complex?.ok) body.complex = complex.value;
  const allowed = districtsFor(draft.city);
  if (!(allowed as readonly string[]).includes(draft.district)) return { ok: false, code: "district" };
  return { ok: true, body };
}
