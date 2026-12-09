import type {
  BotFunnelAnalyticsDTO,
  BotFunnelStepName,
  FunnelAnalyticsDTO,
  GrowthAnalyticsDTO,
  MarketplaceAnalyticsDTO,
  TrafficAnalyticsDTO,
  VitalName,
  VitalRating,
  VitalsAnalyticsDTO,
  WebFunnelStep,
} from "@core/shared-types";
import { almatyBucketStart, bucketStarts, type ResolvedAnalyticsWindow } from "./analytics.range";
import type { AnalyticsEventRow, GrowthRow, MarketplaceRow } from "./analytics.read";

const VITAL_NAMES: readonly VitalName[] = ["LCP", "INP", "CLS", "TTFB"];
const VITAL_RATINGS: readonly VitalRating[] = ["good", "needs-improvement", "poor"];
const WEB_FUNNEL: readonly WebFunnelStep[] = ["listing_view", "phone_reveal", "telegram_click", "message_sent"];
const BOT_FUNNEL: readonly { name: BotFunnelStepName; event: string }[] = [
  { name: "started", event: "bot_start" },
  { name: "registered", event: "bot_registered" },
  { name: "post_started", event: "bot_post_started" },
  { name: "post_submitted", event: "bot_post_submitted" },
  { name: "confirmed", event: "bot_confirmed" },
];

function windowDto(window: ResolvedAnalyticsWindow) {
  return { range: window.range, from: window.from.toISOString(), to: window.to.toISOString() };
}

function inRange(at: Date, from: Date, to: Date): boolean {
  const time = at.getTime();
  return time >= from.getTime() && time <= to.getTime();
}

function ratio(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 10_000) / 10_000;
}

function delta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  const total = values.reduce((sum, value) => sum + value, 0);
  return Math.round(total / values.length);
}

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const rank = (p / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  const lowValue = sorted[low] ?? 0;
  const highValue = sorted[high] ?? lowValue;
  const value = low === high ? lowValue : lowValue + (highValue - lowValue) * (rank - low);
  return Math.round(value * 1000) / 1000;
}

function propString(props: Record<string, unknown>, key: string): string {
  const value = props[key];
  return typeof value === "string" ? value : "";
}

function bucketKey(at: Date, window: ResolvedAnalyticsWindow): string {
  return almatyBucketStart(at, window.unit).toISOString();
}

function topEntries(counts: Map<string, number>, limit: number): { key: string; count: number }[] {
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, limit)
    .map(([key, count]) => ({ key, count }));
}

export function buildTraffic(rows: AnalyticsEventRow[], window: ResolvedAnalyticsWindow): TrafficAnalyticsDTO {
  const current = rows.filter((row) => row.name === "pageview" && inRange(row.at, window.from, window.to));
  const previous = rows.filter(
    (row) => row.name === "pageview" && inRange(row.at, window.previousFrom, new Date(window.from.getTime() - 1)),
  );
  const visitors = new Set(current.map((row) => row.anonymousId)).size;
  const previousVisitors = new Set(previous.map((row) => row.anonymousId)).size;
  const seriesMap = new Map<string, { visitors: Set<string>; pageviews: number }>();
  for (const bucket of bucketStarts(window.from, window.to, window.unit)) {
    seriesMap.set(bucket.toISOString(), { visitors: new Set(), pageviews: 0 });
  }
  const pages = new Map<string, { pageviews: number; visitors: Set<string> }>();
  const referrers = new Map<string, number>();
  const devices = new Map<string, number>();
  const locales = new Map<string, number>();

  for (const row of current) {
    const slot = seriesMap.get(bucketKey(row.at, window));
    if (slot) {
      slot.pageviews += 1;
      slot.visitors.add(row.anonymousId);
    }
    const path = row.path || "/";
    const page = pages.get(path) ?? { pageviews: 0, visitors: new Set<string>() };
    page.pageviews += 1;
    page.visitors.add(row.anonymousId);
    pages.set(path, page);
    const referrer = propString(row.props, "referrer") || "direct";
    referrers.set(referrer, (referrers.get(referrer) ?? 0) + 1);
    const device = propString(row.props, "device") || "unknown";
    devices.set(device, (devices.get(device) ?? 0) + 1);
    const locale = propString(row.props, "locale") || "unknown";
    locales.set(locale, (locales.get(locale) ?? 0) + 1);
  }

  return {
    ...windowDto(window),
    visitors,
    pageviews: current.length,
    previous: { visitors: previousVisitors, pageviews: previous.length },
    deltas: { visitors: delta(visitors, previousVisitors), pageviews: delta(current.length, previous.length) },
    series: [...seriesMap.entries()].map(([t, slot]) => ({
      t,
      visitors: slot.visitors.size,
      pageviews: slot.pageviews,
    })),
    topPages: [...pages.entries()]
      .sort((left, right) => right[1].pageviews - left[1].pageviews || left[0].localeCompare(right[0]))
      .slice(0, 8)
      .map(([path, page]) => ({ path, pageviews: page.pageviews, visitors: page.visitors.size })),
    referrers: topEntries(referrers, 8).map((entry) => ({ referrer: entry.key, count: entry.count })),
    devices: topEntries(devices, 8).map((entry) => ({ device: entry.key, count: entry.count })),
    locales: topEntries(locales, 8).map((entry) => ({ locale: entry.key, count: entry.count })),
  };
}

function funnelCounts(rows: AnalyticsEventRow[], name: string): { events: number; visitors: number } {
  const matched = rows.filter((row) => row.name === name);
  return { events: matched.length, visitors: new Set(matched.map((row) => row.anonymousId)).size };
}

export function buildFunnel(rows: AnalyticsEventRow[], window: ResolvedAnalyticsWindow): FunnelAnalyticsDTO {
  const current = rows.filter((row) => inRange(row.at, window.from, window.to));
  const base = funnelCounts(current, "listing_view").visitors;
  return {
    ...windowDto(window),
    steps: WEB_FUNNEL.map((name) => {
      const counts = funnelCounts(current, name);
      return {
        name,
        events: counts.events,
        visitors: counts.visitors,
        conversion: name === "listing_view" ? null : ratio(counts.visitors, base),
      };
    }),
  };
}

function isVitalName(value: string): value is VitalName {
  return (VITAL_NAMES as readonly string[]).includes(value);
}

function isVitalRating(value: string): value is VitalRating {
  return (VITAL_RATINGS as readonly string[]).includes(value);
}

export function buildVitals(rows: AnalyticsEventRow[], window: ResolvedAnalyticsWindow): VitalsAnalyticsDTO {
  const samples = new Map<VitalName, number[]>();
  const ratings = new Map<VitalName, Record<VitalRating, number>>();
  const byPage = new Map<string, number[]>();
  for (const name of VITAL_NAMES) {
    samples.set(name, []);
    ratings.set(name, { good: 0, "needs-improvement": 0, poor: 0 });
  }

  for (const row of rows) {
    if (row.name !== "vitals" || !inRange(row.at, window.from, window.to)) continue;
    const metric = propString(row.props, "metric");
    const rawValue = row.props.value;
    if (!isVitalName(metric) || typeof rawValue !== "number" || !Number.isFinite(rawValue)) continue;
    samples.get(metric)?.push(rawValue);
    const rating = propString(row.props, "rating");
    const ratingBucket = ratings.get(metric);
    if (ratingBucket && isVitalRating(rating)) {
      ratingBucket[rating] = (ratingBucket[rating] ?? 0) + 1;
    }
    const path = row.path || "/";
    const key = `${metric}\u0000${path}`;
    const pageSamples = byPage.get(key) ?? [];
    pageSamples.push(rawValue);
    byPage.set(key, pageSamples);
  }

  const worstPages: VitalsAnalyticsDTO["worstPages"] = [];
  const ranked = [...byPage.entries()]
    .map(([key, values]) => {
      const splitAt = key.indexOf("\u0000");
      const metric = key.slice(0, splitAt);
      const path = key.slice(splitAt + 1);
      return { metric, path, p75: percentile(values, 75), samples: values.length };
    })
    .filter((row): row is { metric: VitalName; path: string; p75: number; samples: number } => isVitalName(row.metric) && row.p75 !== null)
    .sort((left, right) => VITAL_NAMES.indexOf(left.metric) - VITAL_NAMES.indexOf(right.metric) || right.p75 - left.p75);

  for (const metric of VITAL_NAMES) {
    for (const row of ranked) {
      if (worstPages.length >= 8) break;
      if (row.metric === metric) worstPages.push(row);
    }
  }

  return {
    ...windowDto(window),
    metrics: VITAL_NAMES.map((name) => ({
      name,
      p75: percentile(samples.get(name) ?? [], 75),
      samples: (samples.get(name) ?? []).length,
      ratings: ratings.get(name) ?? { good: 0, "needs-improvement": 0, poor: 0 },
    })),
    worstPages,
  };
}

export function buildMarketplace(rows: MarketplaceRow[], window: ResolvedAnalyticsWindow): MarketplaceAnalyticsDTO {
  const current = rows.filter((row) => inRange(row.at, window.from, window.to));
  const series = new Map<string, { rent: number; sale: number }>();
  for (const bucket of bucketStarts(window.from, window.to, window.unit)) {
    series.set(bucket.toISOString(), { rent: 0, sale: 0 });
  }
  const propertyTypes = new Map<string, number>();
  const districts = new Map<string, { count: number; prices: number[]; perM2: number[] }>();

  for (const row of current) {
    const slot = series.get(bucketKey(row.at, window));
    if (slot && (row.dealType === "rent" || row.dealType === "sale")) slot[row.dealType] += 1;
    propertyTypes.set(row.propertyType, (propertyTypes.get(row.propertyType) ?? 0) + 1);
    const district = districts.get(row.district) ?? { count: 0, prices: [], perM2: [] };
    district.count += 1;
    district.prices.push(row.price);
    if (row.areaM2 && row.areaM2 > 0) district.perM2.push(row.price / row.areaM2);
    districts.set(row.district, district);
  }

  return {
    ...windowDto(window),
    series: [...series.entries()].map(([t, slot]) => ({ t, rent: slot.rent, sale: slot.sale })),
    byPropertyType: topEntries(propertyTypes, 20).map((entry) => ({ propertyType: entry.key, count: entry.count })),
    byDistrict: [...districts.entries()]
      .sort((left, right) => right[1].count - left[1].count || left[0].localeCompare(right[0]))
      .map(([district, stats]) => ({
        district,
        count: stats.count,
        avgPrice: mean(stats.prices),
        avgPricePerM2: mean(stats.perM2),
      })),
  };
}

function countBy(rows: GrowthRow[], pick: (row: GrowthRow) => string): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = pick(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return topEntries(counts, 12);
}

export function buildGrowth(
  rows: GrowthRow[],
  botUsers: { active: number; blocked: number },
  window: ResolvedAnalyticsWindow,
): GrowthAnalyticsDTO {
  const current = rows.filter((row) => inRange(row.at, window.from, window.to));
  const series = new Map<string, number>();
  for (const bucket of bucketStarts(window.from, window.to, window.unit)) series.set(bucket.toISOString(), 0);
  for (const row of current) {
    const key = bucketKey(row.at, window);
    if (series.has(key)) series.set(key, (series.get(key) ?? 0) + 1);
  }
  return {
    ...windowDto(window),
    series: [...series.entries()].map(([t, registrations]) => ({ t, registrations })),
    languages: countBy(current, (row) => row.language).map((entry) => ({ language: entry.key, count: entry.count })),
    sources: countBy(current, (row) => row.source).map((entry) => ({ source: entry.key, count: entry.count })),
    botUsers: {
      active: botUsers.active,
      blocked: botUsers.blocked,
      total: botUsers.active + botUsers.blocked,
    },
  };
}

export function buildBotFunnel(rows: AnalyticsEventRow[], window: ResolvedAnalyticsWindow): BotFunnelAnalyticsDTO {
  const current = rows.filter((row) => inRange(row.at, window.from, window.to));
  const steps = BOT_FUNNEL.map((step, index) => {
    const counts = funnelCounts(current, step.event);
    const previous = index === 0 ? null : funnelCounts(current, BOT_FUNNEL[index - 1]?.event ?? "").visitors;
    return {
      name: step.name,
      events: counts.events,
      visitors: counts.visitors,
      conversion: index === 0 ? (counts.visitors > 0 ? 1 : null) : ratio(counts.visitors, previous ?? 0),
      dropOff: index === 0 || previous === null ? null : ratio(Math.max(0, previous - counts.visitors), previous),
    };
  });

  const reached = new Map<string, { entered: Set<string>; abandoned: Set<string> }>();
  for (const row of current) {
    const step = propString(row.props, "step");
    if (!step) continue;
    const bucket = reached.get(step) ?? { entered: new Set<string>(), abandoned: new Set<string>() };
    if (row.name === "bot_post_step") bucket.entered.add(row.anonymousId);
    if (row.name === "bot_post_abandoned") bucket.abandoned.add(row.anonymousId);
    reached.set(step, bucket);
  }

  return {
    ...windowDto(window),
    steps,
    dropOffByStep: [...reached.entries()]
      .map(([step, sets]) => ({ step, entered: sets.entered.size, abandoned: sets.abandoned.size }))
      .sort((left, right) => right.abandoned - left.abandoned || right.entered - left.entered || left.step.localeCompare(right.step))
      .slice(0, 20),
  };
}
