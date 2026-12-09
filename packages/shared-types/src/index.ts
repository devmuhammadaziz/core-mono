export type UserRole = "user" | "admin";

export type PostStatus = "PENDING_PAYMENT" | "ACTIVE" | "REJECTED";

export type PostSource = "web" | "telegram";

export type ListingStatus =
  | "PENDING_PAYMENT"
  | "PENDING_REVIEW"
  | "ACTIVE"
  | "REJECTED"
  | "EXPIRED"
  | "PAUSED";

/** Major Kazakhstan cities. `almaty` = city Almaty (not Astana’s Almaty district). */
export type CityId =
  | "astana"
  | "almaty"
  | "shymkent"
  | "karaganda"
  | "aktobe"
  | "taraz"
  | "pavlodar"
  | "oskemen"
  | "semey"
  | "atyrau"
  | "kostanay"
  | "kyzylorda"
  | "petropavl"
  | "aktau"
  | "turkistan"
  | "oral";

export const CITIES: readonly CityId[] = [
  "astana",
  "almaty",
  "shymkent",
  "karaganda",
  "aktobe",
  "taraz",
  "pavlodar",
  "oskemen",
  "semey",
  "atyrau",
  "kostanay",
  "kyzylorda",
  "petropavl",
  "aktau",
  "turkistan",
  "oral",
] as const;

export const DEFAULT_CITY: CityId = "astana";

/**
 * District / rayon ids. Scoped by `city` on listings — Astana’s `almaty` district
 * is fine alongside city id `almaty`.
 */
export type District =
  | "esil"
  | "almaty"
  | "saryarka"
  | "baikonur"
  | "nura"
  | "koshi"
  | "almaly"
  | "bostandyk"
  | "medeu"
  | "auezov"
  | "turksib"
  | "zhetysu"
  | "nauryzbai"
  | "alatau"
  | "abai"
  | "al_farabi"
  | "enbekshi"
  | "karatau"
  | "kazybek_bi"
  | "oktyabr"
  | "alihan"
  | "center"
  | "north"
  | "south"
  | "east"
  | "west"
  | "other";

export const DISTRICTS_BY_CITY: Record<CityId, readonly District[]> = {
  astana: ["esil", "almaty", "saryarka", "baikonur", "nura", "koshi"],
  almaty: ["almaly", "bostandyk", "medeu", "auezov", "turksib", "zhetysu", "nauryzbai", "alatau"],
  shymkent: ["abai", "al_farabi", "enbekshi", "karatau"],
  karaganda: ["kazybek_bi", "oktyabr", "alihan"],
  aktobe: ["center", "north", "south", "other"],
  taraz: ["center", "north", "south", "other"],
  pavlodar: ["center", "north", "south", "other"],
  oskemen: ["center", "north", "south", "other"],
  semey: ["center", "north", "south", "other"],
  atyrau: ["center", "north", "south", "other"],
  kostanay: ["center", "north", "south", "other"],
  kyzylorda: ["center", "north", "south", "other"],
  petropavl: ["center", "north", "south", "other"],
  aktau: ["center", "north", "south", "other"],
  turkistan: ["center", "north", "south", "other"],
  oral: ["center", "north", "south", "other"],
};

export function isValidCityDistrict(city: CityId, district: District): boolean {
  return (DISTRICTS_BY_CITY[city] as readonly string[]).includes(district);
}

export function districtsForCity(city: CityId): readonly District[] {
  return DISTRICTS_BY_CITY[city];
}

export type RoomCount = 0 | 1 | 2 | 3 | 4;

export type BuildingStructure = "monolith" | "brick" | "panel";

export type FurnishLevel = "full" | "partial" | "none";

export type ConditionLevel = "euro-renovation" | "good" | "cosmetic";

export type OwnerType = "owner" | "agent";

export type AmenityKey =
  | "internet"
  | "parking"
  | "balcony"
  | "concierge"
  | "elevator"
  | "security"
  | "playground"
  | "ac"
  | "washing_machine"
  | "dishwasher"
  | "near_metro";

export type ApplianceKey =
  | "fridge"
  | "stove"
  | "oven"
  | "microwave"
  | "washer"
  | "tv"
  | "dishwasher";

export interface User {
  id: string;
  email?: string;
  phone?: string;
  name: string;
  role: UserRole;
  telegramId?: string;
  telegramUsername?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface CreateUserInput {
  email?: string;
  phone?: string;
  name: string;
  password: string;
  role?: UserRole;
  telegramId?: string;
}

export interface Post {
  id: string;
  title: string;
  description: string;
  price: number;
  district: string;
  rooms: number;
  contactPhone: string;
  status: PostStatus;
  source: PostSource;
  authorId: string;
  createdAt: string;
}

export interface CreatePostInput {
  title: string;
  description: string;
  price: number;
  district: string;
  rooms: number;
  contactPhone: string;
  source?: PostSource;
  authorId: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  database: "connected" | "disconnected";
  timestamp: string;
  uptime: number;
}

export interface ListingOwner {
  id: string;
  name: string;
  type: OwnerType;
  verified: boolean;
  memberSince: string;
  responseTime: string;
  listingsCount: number;
  phone: string;
  telegram?: string;
}

export interface Listing {
  id: string;
  title: string;
  description: string;
  price: number;
  deposit: number;
  city: CityId;
  district: District;
  complex: string;
  address: string;
  lat: number;
  lng: number;
  rooms: RoomCount;
  area: number;
  kitchenArea: number;
  floor: number;
  floorsTotal: number;
  buildingType: BuildingStructure;
  yearBuilt: number;
  ceilingHeight: number;
  condition: ConditionLevel;
  furnished: FurnishLevel;
  appliances: ApplianceKey[];
  amenities: AmenityKey[];
  petsAllowed: boolean;
  childrenAllowed: boolean;
  utilitiesIncluded: boolean;
  minTermMonths: number;
  availableFrom: string;
  nearMetro: boolean;
  photos: string[];
  status: ListingStatus;
  source: PostSource;
  verified: boolean;
  isNew: boolean;
  views: number;
  favoritesCount: number;
  contactPhone: string;
  telegramUsername?: string;
  authorId: string;
  owner: ListingOwner;
  publishedAt: string;
  createdAt: string;
}

export interface ListingCardDTO {
  id: string;
  title: string;
  price: number;
  city: CityId;
  district: District;
  address: string;
  complex: string;
  rooms: RoomCount;
  area: number;
  floor: number;
  floorsTotal: number;
  coverPhoto: string;
  photoCount: number;
  verified: boolean;
  furnished: FurnishLevel;
  petsAllowed: boolean;
  isNew: boolean;
  createdAt: string;
  publishedAt: string;
}

export interface DistrictStat {
  city: CityId;
  district: District;
  listingCount: number;
  photo: string;
}

export interface CityStat {
  city: CityId;
  listingCount: number;
  photo: string;
}

export interface ListingsPage {
  data: ListingCardDTO[];
  nextCursor: string | null;
  total: number;
}

export type ListingSort =
  | "newest"
  | "price_asc"
  | "price_desc"
  | "area_desc";

export interface ListingSearchParams {
  q?: string;
  city?: CityId | CityId[];
  district?: District | District[];
  rooms?: RoomCount | RoomCount[];
  priceMin?: number;
  priceMax?: number;
  areaMin?: number;
  areaMax?: number;
  notFirstFloor?: boolean;
  notLastFloor?: boolean;
  furnished?: FurnishLevel | boolean;
  pets?: boolean;
  children?: boolean;
  buildingType?: BuildingStructure | BuildingStructure[];
  verified?: boolean;
  isNew?: boolean;
  nearMetro?: boolean;
  sort?: ListingSort;
  cursor?: string;
  limit?: number;
}

export interface SavedSearch {
  id: string;
  name: string;
  params: ListingSearchParams;
  notifyTelegram: boolean;
  createdAt: string;
}

export interface InboxMessage {
  id: string;
  listingId: string;
  listingTitle: string;
  body: string;
  createdAt: string;
  toOwnerId: string;
}

export interface ListingReport {
  id: string;
  listingId: string;
  reason: string;
  details?: string;
  createdAt: string;
}

export interface PricingPlan {
  id: "standard" | "plus" | "max";
  priceKzt: number;
  days: number;
  topPlacementDays: number;
  highlight: boolean;
}

export interface CreateListingDraft {
  city: CityId;
  district: District;
  address: string;
  complex: string;
  rooms: RoomCount;
  area: number;
  kitchenArea: number;
  floor: number;
  floorsTotal: number;
  price: number;
  deposit: number;
  title: string;
  description: string;
  furnished: FurnishLevel;
  petsAllowed: boolean;
  childrenAllowed: boolean;
  buildingType: BuildingStructure;
  yearBuilt: number;
  ceilingHeight: number;
  condition: ConditionLevel;
  amenities: AmenityKey[];
  appliances: ApplianceKey[];
  utilitiesIncluded: boolean;
  minTermMonths: number;
  availableFrom: string;
  photos: string[];
  contactPhone: string;
  telegramUsername?: string;
  planId: PricingPlan["id"];
  orderCode: string;
  receiptName?: string;
}

// --- Telegram bot marketplace ---

export type DealType = "rent" | "sale";

export type BotPropertyType =
  | "apartment"
  | "house"
  | "room"
  | "commercial"
  | "land";

export type BotOwnerType = "owner" | "agent" | "developer";

export type BotLanguage = "ru" | "kk";

export type BotListingStatus =
  | "PENDING_REVIEW"
  | "PUBLISHING"
  | "ACTIVE"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

/** Bot uses the same district ids as the web app. */
export type BotDistrict = District;

export type BotCity = CityId;

export type BuildingTypeBot = "monolith" | "brick" | "panel" | "other";

export type ConditionBot =
  | "euro"
  | "good"
  | "cosmetic"
  | "needs_repair"
  | "rough";

export type FurnishedBot = "full" | "partial" | "none";

export type CommercialSubtype =
  | "office"
  | "retail"
  | "warehouse"
  | "cafe"
  | "flexible"
  | "other";

export type LandPurpose =
  | "izhs"
  | "dacha"
  | "commercial"
  | "agri"
  | "other";

export type HeatingType =
  | "central"
  | "gas"
  | "electric"
  | "stove"
  | "none";

export type WallMaterial =
  | "brick"
  | "block"
  | "wood"
  | "frame"
  | "monolith"
  | "other";

export type Audience = "any" | "women" | "men" | "family";

export type Bargain = "possible" | "fixed";

export type DocumentsStatus = "ready" | "in_progress";

export type LandAct = "ready" | "in_progress";

export type PetsPolicy = "yes" | "no" | "negotiable";

export type MinTerm = "1" | "3" | "6" | "12" | "any";

export interface TelegramUserDTO {
  id: string;
  telegramId: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  phoneVerified: boolean;
  language: BotLanguage;
  source: "telegram" | "web";
  role: UserRole;
  isBlocked: boolean;
  listingsCount: number;
  lastSeenAt?: string;
  registeredAt?: string;
  createdAt: string;
}

export interface BotPhoto {
  tgFileId: string;
  tgFileUniqueId: string;
  width?: number;
  height?: number;
  url?: string;
}

export interface ListingDraft {
  dealType: DealType;
  propertyType: BotPropertyType;
  ownerType: BotOwnerType;
  city: BotCity;
  district: BotDistrict;
  address: string;
  complex?: string;
  photos: BotPhoto[];
  details: Record<string, unknown>;
  price: number;
  deposit?: number;
  description?: string;
  contactPhone: string;
  whatsapp: boolean;
  showUsername?: boolean;
  telegramUsername?: string;
}

export interface TelegramListingDTO {
  id: string;
  code: string;
  dealType: DealType;
  propertyType: BotPropertyType;
  ownerType: BotOwnerType;
  city: BotCity;
  district: BotDistrict;
  address: string;
  complex?: string;
  details: Record<string, unknown>;
  price: number;
  deposit?: number;
  description?: string;
  photos: BotPhoto[];
  contactPhone: string;
  whatsapp: boolean;
  telegramUsername?: string;
  authorId: string;
  authorTelegramId: number;
  source: "telegram";
  status: BotListingStatus;
  rejectReason?: string;
  channelMessageIds?: number[];
  moderatedBy?: string;
  moderatedAt?: string;
  publishedAt?: string;
  expiresAt?: string;
  contentHash?: string;
  createdAt: string;
}

export interface AdminUserStats {
  total: number;
  today: number;
  withPhone: number;
}

export interface AdminUsersPage {
  data: TelegramUserDTO[];
  nextCursor?: string;
}
