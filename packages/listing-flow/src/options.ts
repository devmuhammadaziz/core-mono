import type { BotOwnerType, BotPropertyType, CityId, DealType, District } from "@core/shared-types";
import { CITIES, DISTRICTS_BY_CITY, districtsForCity, isValidCityDistrict } from "@core/shared-types";

export { CITIES, DISTRICTS_BY_CITY, districtsForCity, isValidCityDistrict };

export const DEAL_TYPES = ["rent", "sale"] as const satisfies readonly DealType[];

export const PROPERTY_TYPES = ["apartment", "house", "room", "commercial", "land"] as const satisfies readonly BotPropertyType[];

export const PROPERTY_TYPES_BY_DEAL: Record<DealType, readonly BotPropertyType[]> = {
  rent: ["apartment", "house", "room", "commercial"],
  sale: ["apartment", "house", "commercial", "land"],
};

export const OWNER_TYPES = ["owner", "agent", "developer"] as const satisfies readonly BotOwnerType[];

export const OWNER_TYPES_BY_DEAL: Record<DealType, readonly BotOwnerType[]> = {
  rent: ["owner", "agent"],
  sale: ["owner", "agent", "developer"],
};

/** Bot room chips. `studio` stores 0, `5+` stores 5. */
export const ROOM_CHOICES = [
  { id: "studio", rooms: 0 },
  { id: "1", rooms: 1 },
  { id: "2", rooms: 2 },
  { id: "3", rooms: 3 },
  { id: "4", rooms: 4 },
  { id: "5+", rooms: 5 },
] as const;

export const BUILDING_TYPES = ["monolith", "brick", "panel", "other"] as const;
export const CONDITIONS = ["euro", "good", "cosmetic", "needs_repair", "rough"] as const;
export const FURNISHED = ["full", "partial", "none"] as const;
export const APPLIANCES = ["fridge", "washer", "dishwasher", "ac", "tv", "stove"] as const;
export const AMENITIES_APARTMENT = [
  "elevator",
  "parking",
  "concierge",
  "security",
  "balcony",
  "yard",
  "playground",
  "internet",
] as const;
export const HOUSE_FLOORS = ["1", "2", "3", "4+"] as const;
export const WALL_MATERIALS = ["brick", "block", "wood", "frame", "monolith", "other"] as const;
export const BATHROOMS = ["1", "2", "3", "4+"] as const;
export const HEATING = ["central", "gas", "electric", "stove", "none"] as const;
export const COMMUNICATIONS = ["gas", "electric", "water", "well", "sewer", "internet"] as const;
export const HOUSE_EXTRAS = [
  "garage",
  "bathhouse",
  "pool",
  "basement",
  "summer_kitchen",
  "fenced_plot",
  "parking",
  "gazebo",
] as const;
export const APARTMENT_ROOMS = ["2", "3", "4", "5+"] as const;
export const AUDIENCE = ["any", "women", "men", "family"] as const;
export const ROOM_AMENITIES = [
  "internet",
  "washer",
  "ac",
  "fridge",
  "balcony",
  "elevator",
  "parking",
] as const;
export const COMMERCIAL_TYPES = ["office", "retail", "warehouse", "cafe", "flexible", "other"] as const;
export const COMMERCIAL_AMENITIES = [
  "parking",
  "street_windows",
  "ventilation",
  "ac",
  "security",
  "internet",
  "toilet",
  "furniture",
] as const;
export const LAND_PURPOSE = ["izhs", "dacha", "commercial", "agri", "other"] as const;
export const LAND_COMMUNICATIONS = ["gas", "electric", "water", "sewer", "road"] as const;
export const LAND_ACT = ["ready", "in_progress"] as const;
export const MIN_TERM = ["1", "3", "6", "12", "any"] as const;
export const PETS = ["yes", "no", "negotiable"] as const;
export const YES_NO = ["yes", "no"] as const;
export const BARGAIN = ["possible", "fixed"] as const;
export const DOCUMENTS = ["ready", "in_progress"] as const;
export const ENCUMBRANCE = ["no", "yes"] as const;
export const MORTGAGE = ["yes", "no"] as const;

export const MAX_PHOTOS = 10;

export function propertyTypesForDeal(deal: DealType | undefined): readonly BotPropertyType[] {
  if (!deal) return PROPERTY_TYPES;
  return PROPERTY_TYPES_BY_DEAL[deal];
}

export function ownerTypesForDeal(deal: DealType | undefined): readonly BotOwnerType[] {
  if (!deal) return OWNER_TYPES;
  return OWNER_TYPES_BY_DEAL[deal];
}

export function districtsFor(city: CityId | undefined): readonly District[] {
  if (!city) return DISTRICTS_BY_CITY.astana;
  return districtsForCity(city);
}

export function isDealType(value: string): value is DealType {
  return value === "rent" || value === "sale";
}

export function isPropertyType(value: string): value is BotPropertyType {
  return (PROPERTY_TYPES as readonly string[]).includes(value);
}

export function isOwnerType(value: string): value is BotOwnerType {
  return (OWNER_TYPES as readonly string[]).includes(value);
}

export function isCityId(value: string): value is CityId {
  return (CITIES as readonly string[]).includes(value);
}
