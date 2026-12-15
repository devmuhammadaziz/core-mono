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

/** Rent monthly vs buy/sell full price */
export type DealType = "rent" | "sale";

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
  dealType: DealType;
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
  dealType: DealType;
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
  dealType?: DealType;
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
  dealType?: DealType;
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
  telegramId?: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  phoneVerified: boolean;
  language: BotLanguage | "en";
  source: "telegram" | "web" | "google";
  role: UserRole;
  isBlocked: boolean;
  listingsCount: number;
  googleLinked?: boolean;
  lastSeenAt?: string;
  registeredAt?: string;
  createdAt: string;
}

export type MediaSource = "web" | "telegram";
export type MediaStatus = "pending" | "attached" | "deleted";

export interface MediaVariantMeta {
  key: string;
  url: string;
  width: number;
  height: number;
  bytes: number;
}

export interface MediaRecord {
  id: string;
  ownerUserId: string;
  source: MediaSource;
  listingId?: string | null;
  status: MediaStatus;
  baseKey: string;
  variants: {
    thumb: MediaVariantMeta;
    card: MediaVariantMeta;
    full: MediaVariantMeta;
  };
  blurDataUrl: string;
  originalBytes: number;
  mime: string;
  createdAt: string;
  attachedAt?: string;
}

export interface BotPhoto {
  mediaId?: string;
  tgFileId?: string;
  tgFileUniqueId?: string;
  width?: number;
  height?: number;
  /** Full-size public URL (R2). */
  url?: string;
  thumbUrl?: string;
  cardUrl?: string;
  blurDataUrl?: string;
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
  authorTelegramId?: number;
  source: "telegram" | "web";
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

// --- Admin console ---

export type AdminRole = "owner" | "admin" | "moderator" | "analyst";

export const ADMIN_ROLES: readonly AdminRole[] = ["owner", "admin", "moderator", "analyst"];

export interface AdminUserDTO {
  id: string;
  username: string;
  role: AdminRole;
  telegramId?: number;
  mustChangePassword: boolean;
  disabled: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface AdminSessionDTO {
  id: string;
  adminId: string;
  ip?: string;
  userAgent?: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  revokedAt?: string;
  current: boolean;
}

export interface AdminLoginResult {
  accessToken: string;
  refreshToken: string;
  mustChangePassword: boolean;
  user: AdminUserDTO;
}

export interface AuditLogDTO {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType?: string;
  targetId?: string;
  meta?: Record<string, string | number | boolean>;
  ip?: string;
  userAgent?: string;
  at: string;
}

export interface AuditLogPage {
  data: AuditLogDTO[];
  nextCursor?: string;
}

export interface MetricsOverviewDTO {
  from: string;
  to: string;
  requests: number;
  errors: number;
  errorRate: number;
  latencyMs: {
    p50: number;
    p95: number;
    p99: number;
  };
}

export type MetricClientKind = "website" | "console" | "telegram-bot";

export const METRIC_CLIENT_KINDS: readonly MetricClientKind[] = [
  "website",
  "console",
  "telegram-bot",
];

export interface RouteMetricDTO {
  route: string;
  method: string;
  kind: MetricClientKind;
  requests: number;
  c4xx: number;
  c5xx: number;
  avgMs: number;
  maxMs: number;
  latencyMs: {
    p50: number;
    p95: number;
    p99: number;
  };
}

export interface ErrorEventDTO {
  id: string;
  at: string;
  message: string;
  name?: string;
  code?: string;
  path?: string;
  method?: string;
  status?: number;
  requestId?: string;
  fingerprint?: string;
}

export interface ErrorEventPage {
  data: ErrorEventDTO[];
  nextCursor?: string;
}

export interface HealthOverviewDTO {
  status: "ok" | "degraded" | "down";
  database: "connected" | "disconnected";
  latencyMs: number | null;
  botLastSeenAt: string | null;
  openIncidents: number;
  openAlerts: number;
  checkedAt: string;
}

export type IncidentSeverity = "low" | "medium" | "high" | "critical";

export type IncidentStatus = "open" | "acknowledged" | "resolved";

export interface IncidentDTO {
  id: string;
  title: string;
  summary: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  source: string;
  openedAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  updatedAt: string;
}

export type AdminAlertSeverity = "info" | "warning" | "critical";

export type AdminAlertStatus = "open" | "acknowledged" | "resolved";

export interface AdminAlertDTO {
  id: string;
  title: string;
  message: string;
  severity: AdminAlertSeverity;
  status: AdminAlertStatus;
  source: string;
  incidentId?: string;
  createdAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

export type BannerLevel = "info" | "warning" | "critical";

export interface BannerTextDTO {
  ru: string;
  kk: string;
  en: string;
}

export interface PublicBannerDTO {
  enabled: boolean;
  level: BannerLevel;
  text: BannerTextDTO;
}

export interface AppSettingsDTO {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationsOpen: boolean;
  listingsOpen: boolean;
  dailyPostLimit: number;
  maxPendingPerUser: number;
  bannerEnabled: boolean;
  bannerLevel: BannerLevel;
  bannerMessage: string;
  bannerText: BannerTextDTO;
  telegramAlertsEnabled: boolean;
  updatedAt: string;
}

export type BroadcastAudience = "all" | "telegram" | "landlords" | "staff";

export const BROADCAST_AUDIENCES: readonly BroadcastAudience[] = [
  "all",
  "telegram",
  "landlords",
  "staff",
];

export type BroadcastStatus =
  | "draft"
  | "scheduled"
  | "sending"
  | "sent"
  | "failed"
  | "cancelled";

export interface BroadcastDTO {
  id: string;
  title: string;
  bodyHtml: string;
  audience: BroadcastAudience;
  status: BroadcastStatus;
  scheduledAt?: string;
  sentAt?: string;
  createdBy: string;
  targeted: number;
  sent: number;
  failed: number;
  createdAt: string;
  updatedAt: string;
}

export type AdminSearchKind = "user" | "listing" | "admin" | "broadcast" | "incident";

export interface AdminSearchResult {
  kind: AdminSearchKind;
  id: string;
  label: string;
  description?: string;
  href: string;
}

export interface PublicConfigDTO {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  bannerEnabled: boolean;
  bannerMessage: string;
  banner: PublicBannerDTO;
}

export interface RuntimeSettingsDTO extends AppSettingsDTO {
  postingEnabled: boolean;
}

export type BotJobStatus = "pending" | "running" | "succeeded" | "failed" | "cancelled";

export interface BotJobDTO {
  id: string;
  type: string;
  status: BotJobStatus;
  payload: Record<string, string | number | boolean | null>;
  runAt: string;
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  workerId?: string;
  lockedAt?: string;
  finishedAt?: string;
  createdAt: string;
}

export interface AdminListingCounts {
  PENDING_REVIEW: number;
  PUBLISHING: number;
  ACTIVE: number;
  REJECTED: number;
  WITHDRAWN: number;
  EXPIRED: number;
  deleted: number;
}

export interface AdminListingListItem {
  id: string;
  code: string;
  status: BotListingStatus;
  dealType: DealType;
  propertyType: BotPropertyType;
  city: BotCity;
  district: string;
  address: string;
  price: number;
  contactPhoneMasked: string;
  authorTelegramId?: number;
  createdAt: string;
  publishedAt?: string;
  deletedAt?: string;
}

export interface AdminListingDetailDTO extends AdminListingListItem {
  description?: string;
  deposit?: number;
  rejectReason?: string;
  ownerType: BotOwnerType;
  photoCount: number;
  photoUrls: string[];
  authorId: string;
  authorName: string;
  authorBlocked: boolean;
  channelMessageIds: number[];
  expiresAt?: string;
  moderatedBy?: string;
  moderatedAt?: string;
}

export interface AdminListingPage {
  data: AdminListingListItem[];
  nextCursor?: string;
  counts: AdminListingCounts;
}

export interface AdminBulkFailure {
  id: string;
  code: string;
  message: string;
}

export interface AdminBulkResult {
  ok: string[];
  failed: AdminBulkFailure[];
}

export interface BroadcastPage {
  data: BroadcastDTO[];
  nextCursor?: string;
}

export interface BroadcastPreviewDTO {
  count: number;
  sample: { id: string; label: string }[];
}

export interface BroadcastRecipientDTO {
  telegramId: number;
}

export interface BroadcastRecipientPage {
  data: BroadcastRecipientDTO[];
  nextCursor?: string;
}

export type DashboardRange = "7d" | "30d" | "90d";

export interface DashboardKpiDTO {
  key: string;
  label: string;
  value: number;
  previous: number;
  delta: number;
  deltaPct: number;
  sparkline: number[];
}

export interface DashboardPointDTO {
  date: string;
  value: number;
}

export interface AdminDashboardDTO {
  range: DashboardRange;
  from: string;
  to: string;
  kpis: DashboardKpiDTO[];
  series: {
    users: DashboardPointDTO[];
    listings: DashboardPointDTO[];
    requests: DashboardPointDTO[];
  };
  pending: AdminListingListItem[];
  activity: AuditLogDTO[];
}

export type AnalyticsRange = "1h" | "6h" | "24h" | "7d" | "30d" | "90d";

export interface AnalyticsWindow {
  range: AnalyticsRange;
  from: string;
  to: string;
}

export interface TrafficAnalyticsDTO extends AnalyticsWindow {
  visitors: number;
  pageviews: number;
  previous: { visitors: number; pageviews: number };
  deltas: { visitors: number | null; pageviews: number | null };
  series: { t: string; visitors: number; pageviews: number }[];
  topPages: { path: string; pageviews: number; visitors: number }[];
  referrers: { referrer: string; count: number }[];
  devices: { device: string; count: number }[];
  locales: { locale: string; count: number }[];
}

export type WebFunnelStep = "listing_view" | "phone_reveal" | "telegram_click" | "message_sent";

export interface FunnelStepDTO {
  name: WebFunnelStep;
  events: number;
  visitors: number;
  conversion: number | null;
}

export interface FunnelAnalyticsDTO extends AnalyticsWindow {
  steps: FunnelStepDTO[];
}

export type VitalName = "LCP" | "INP" | "CLS" | "TTFB";

export type VitalRating = "good" | "needs-improvement" | "poor";

export interface VitalsMetricDTO {
  name: VitalName;
  p75: number | null;
  samples: number;
  ratings: Record<VitalRating, number>;
}

export interface VitalsAnalyticsDTO extends AnalyticsWindow {
  metrics: VitalsMetricDTO[];
  worstPages: { path: string; metric: VitalName; p75: number; samples: number }[];
}

export interface MarketplaceAnalyticsDTO extends AnalyticsWindow {
  series: { t: string; rent: number; sale: number }[];
  byPropertyType: { propertyType: string; count: number }[];
  byDistrict: {
    district: string;
    count: number;
    avgPrice: number | null;
    avgPricePerM2: number | null;
  }[];
}

export interface GrowthAnalyticsDTO extends AnalyticsWindow {
  series: { t: string; registrations: number }[];
  languages: { language: string; count: number }[];
  sources: { source: string; count: number }[];
  botUsers: { active: number; blocked: number; total: number };
}

export type BotFunnelStepName =
  | "started"
  | "registered"
  | "post_started"
  | "post_submitted"
  | "confirmed";

export interface BotFunnelStepDTO {
  name: BotFunnelStepName;
  events: number;
  visitors: number;
  conversion: number | null;
  dropOff: number | null;
}

export interface BotFunnelAnalyticsDTO extends AnalyticsWindow {
  steps: BotFunnelStepDTO[];
  dropOffByStep: { step: string; entered: number; abandoned: number }[];
}
