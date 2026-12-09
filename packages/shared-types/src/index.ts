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

export type District =
  | "esil"
  | "almaty"
  | "saryarka"
  | "baikonur"
  | "nura"
  | "koshi";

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
  district: District;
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
