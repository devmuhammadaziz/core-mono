export type AnalyticsEventRow = {
  name: string;
  anonymousId: string;
  path?: string;
  at: Date;
  props: Record<string, unknown>;
};

export type GrowthRow = {
  at: Date;
  language: string;
  source: string;
};

export type MarketplaceRow = {
  at: Date;
  dealType: string;
  propertyType: string;
  district: string;
  price: number;
  areaM2: number | null;
};

export function listingAreaM2(details: unknown): number | null {
  if (!details || typeof details !== "object") return null;
  const record = details as Record<string, unknown>;
  for (const key of ["area_total", "house_area", "room_area", "area"]) {
    const raw = record[key];
    const value = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : Number.NaN;
    if (Number.isFinite(value) && value > 0 && value < 100_000) return value;
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readDate(value: unknown): Date | null {
  const date = value instanceof Date ? value : new Date(typeof value === "string" || typeof value === "number" ? value : "");
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function readTelemetryEvents(raw: unknown): AnalyticsEventRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: AnalyticsEventRow[] = [];
  for (const item of raw) {
    const doc = asRecord(item);
    if (!doc || typeof doc.name !== "string" || typeof doc.anonymousId !== "string") continue;
    const at = readDate(doc.at);
    if (!at) continue;
    const props = asRecord(doc.props) ?? {};
    const path = typeof doc.path === "string" ? doc.path : undefined;
    rows.push({ name: doc.name, anonymousId: doc.anonymousId, path, at, props });
  }
  return rows;
}

export function readGrowthRows(raw: unknown): GrowthRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: GrowthRow[] = [];
  for (const item of raw) {
    const doc = asRecord(item);
    if (!doc) continue;
    const at = readDate(doc.registeredAt) ?? readDate(doc.createdAt);
    if (!at) continue;
    const language = typeof doc.language === "string" && doc.language ? doc.language : "unknown";
    const source = typeof doc.source === "string" && doc.source ? doc.source : "unknown";
    rows.push({ at, language, source });
  }
  return rows;
}

export function readBotUserCounts(raw: unknown): { active: number; blocked: number } {
  let active = 0;
  let blocked = 0;
  if (!Array.isArray(raw)) return { active, blocked };
  for (const item of raw) {
    const doc = asRecord(item);
    if (!doc || typeof doc.count !== "number" || !Number.isFinite(doc.count)) continue;
    if (doc._id === true) blocked += doc.count;
    else active += doc.count;
  }
  return { active, blocked };
}

export function readMarketplaceRows(raw: unknown): MarketplaceRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: MarketplaceRow[] = [];
  for (const item of raw) {
    const doc = asRecord(item);
    if (!doc) continue;
    const at = readDate(doc.createdAt);
    if (!at || typeof doc.price !== "number" || !Number.isFinite(doc.price) || doc.price < 0) continue;
    rows.push({
      at,
      dealType: typeof doc.dealType === "string" ? doc.dealType : "unknown",
      propertyType: typeof doc.propertyType === "string" ? doc.propertyType : "unknown",
      district: typeof doc.district === "string" && doc.district ? doc.district : "unknown",
      price: doc.price,
      areaM2: listingAreaM2(doc.details),
    });
  }
  return rows;
}
