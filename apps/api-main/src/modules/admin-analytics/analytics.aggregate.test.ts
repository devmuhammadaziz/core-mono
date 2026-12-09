import { describe, expect, test } from "bun:test";
import {
  buildBotFunnel,
  buildFunnel,
  buildGrowth,
  buildMarketplace,
  buildTraffic,
  buildVitals,
  percentile,
} from "./analytics.aggregate";
import { clearAnalyticsCache, withAnalyticsCache } from "./analytics.cache";
import { resolveAnalyticsRange } from "./analytics.range";
import {
  listingAreaM2,
  readBotUserCounts,
  readGrowthRows,
  readMarketplaceRows,
  readTelemetryEvents,
  type AnalyticsEventRow,
  type GrowthRow,
  type MarketplaceRow,
} from "./analytics.read";

const NOW = new Date("2026-12-09T12:00:00.000Z");

function event(partial: Partial<AnalyticsEventRow> & Pick<AnalyticsEventRow, "name" | "anonymousId" | "at">): AnalyticsEventRow {
  return { props: {}, ...partial };
}

describe("analytics aggregates", () => {
  test("traffic is empty-safe and compares the previous window", () => {
    const window = resolveAnalyticsRange("24h", NOW);
    const empty = buildTraffic([], window);
    expect(empty.visitors).toBe(0);
    expect(empty.pageviews).toBe(0);
    expect(empty.deltas.pageviews).toBe(0);
    expect(empty.series.length).toBeGreaterThan(0);
    expect(empty.topPages).toEqual([]);

    const previousAt = new Date(window.from.getTime() - 60_000);
    const currentAt = new Date(window.from.getTime() + 60_000);
    const rows = [
      event({ name: "pageview", anonymousId: "a", at: previousAt, path: "/old", props: { device: "desktop", locale: "ru" } }),
      event({ name: "pageview", anonymousId: "a", at: currentAt, path: "/listings", props: { device: "mobile", locale: "kk", referrer: "https://google.com/" } }),
      event({ name: "pageview", anonymousId: "b", at: currentAt, path: "/listings", props: { device: "mobile", locale: "kk" } }),
    ];
    const traffic = buildTraffic(rows, window);
    expect(traffic.visitors).toBe(2);
    expect(traffic.pageviews).toBe(2);
    expect(traffic.previous.pageviews).toBe(1);
    expect(traffic.deltas.pageviews).toBe(100);
    expect(traffic.topPages[0]).toEqual({ path: "/listings", pageviews: 2, visitors: 2 });
    expect(traffic.referrers.some((item) => item.referrer === "direct")).toBe(true);
    expect(traffic.devices[0]?.device).toBe("mobile");
  });

  test("funnel conversion is measured from listing views", () => {
    const window = resolveAnalyticsRange("7d", NOW);
    const at = new Date(window.from.getTime() + 60_000);
    const rows = [
      event({ name: "listing_view", anonymousId: "a", at }),
      event({ name: "listing_view", anonymousId: "a", at }),
      event({ name: "listing_view", anonymousId: "b", at }),
      event({ name: "phone_reveal", anonymousId: "a", at }),
      event({ name: "telegram_click", anonymousId: "b", at }),
    ];
    const funnel = buildFunnel(rows, window);
    expect(funnel.steps.map((step) => [step.name, step.visitors, step.conversion])).toEqual([
      ["listing_view", 2, null],
      ["phone_reveal", 1, 0.5],
      ["telegram_click", 1, 0.5],
      ["message_sent", 0, 0],
    ]);
    expect(buildFunnel([], window).steps.every((step) => step.visitors === 0)).toBe(true);
  });

  test("vitals p75 and worst pages survive an empty range", () => {
    expect(percentile([100, 200, 300, 400], 75)).toBe(325);
    const window = resolveAnalyticsRange("24h", NOW);
    const empty = buildVitals([], window);
    expect(empty.metrics.map((metric) => metric.p75)).toEqual([null, null, null, null]);
    const at = new Date(window.from.getTime() + 60_000);
    const vitals = buildVitals(
      [
        event({ name: "vitals", anonymousId: "a", at, path: "/slow", props: { metric: "LCP", value: 4000, rating: "poor" } }),
        event({ name: "vitals", anonymousId: "b", at, path: "/fast", props: { metric: "LCP", value: 1000, rating: "good" } }),
      ],
      window,
    );
    const lcp = vitals.metrics.find((metric) => metric.name === "LCP");
    expect(lcp?.samples).toBe(2);
    expect(lcp?.ratings.poor).toBe(1);
    expect(vitals.worstPages[0]?.path).toBe("/slow");
  });

  test("marketplace averages price per square meter and stays empty-safe", () => {
    const window = resolveAnalyticsRange("7d", NOW);
    expect(buildMarketplace([], window).series.every((point) => point.rent === 0 && point.sale === 0)).toBe(true);
    const at = new Date(window.from.getTime() + 3_600_000);
    const rows: MarketplaceRow[] = [
      { at, dealType: "rent", propertyType: "apartment", district: "esil", price: 100_000, areaM2: 50 },
      { at, dealType: "rent", propertyType: "apartment", district: "esil", price: 200_000, areaM2: 50 },
      { at, dealType: "sale", propertyType: "house", district: "nura", price: 40_000_000, areaM2: null },
    ];
    const marketplace = buildMarketplace(rows, window);
    const esil = marketplace.byDistrict.find((row) => row.district === "esil");
    expect(esil).toEqual({ district: "esil", count: 2, avgPrice: 150_000, avgPricePerM2: 3000 });
    expect(marketplace.byPropertyType.map((row) => row.propertyType)).toEqual(["apartment", "house"]);
    const rented = marketplace.series.reduce((sum, point) => sum + point.rent, 0);
    const sold = marketplace.series.reduce((sum, point) => sum + point.sale, 0);
    expect(rented).toBe(2);
    expect(sold).toBe(1);
  });

  test("growth and bot funnel are empty-safe", () => {
    const window = resolveAnalyticsRange("7d", NOW);
    const growth = buildGrowth([], { active: 0, blocked: 0 }, window);
    expect(growth.series.every((point) => point.registrations === 0)).toBe(true);
    expect(growth.languages).toEqual([]);
    expect(growth.botUsers).toEqual({ active: 0, blocked: 0, total: 0 });

    const at = new Date(window.from.getTime() + 60_000);
    const users: GrowthRow[] = [
      { at, language: "ru", source: "telegram" },
      { at, language: "kk", source: "web" },
    ];
    const filled = buildGrowth(users, { active: 3, blocked: 1 }, window);
    expect(filled.languages).toEqual([
      { language: "kk", count: 1 },
      { language: "ru", count: 1 },
    ]);
    expect(filled.botUsers.total).toBe(4);

    const emptyFunnel = buildBotFunnel([], window);
    expect(emptyFunnel.steps.map((step) => step.visitors)).toEqual([0, 0, 0, 0, 0]);
    expect(emptyFunnel.dropOffByStep).toEqual([]);

    const funnel = buildBotFunnel(
      [
        event({ name: "bot_start", anonymousId: "a", at }),
        event({ name: "bot_start", anonymousId: "b", at }),
        event({ name: "bot_registered", anonymousId: "a", at }),
        event({ name: "bot_post_started", anonymousId: "a", at }),
        event({ name: "bot_post_step", anonymousId: "a", at, props: { step: "photos" } }),
        event({ name: "bot_post_abandoned", anonymousId: "b", at, props: { step: "district" } }),
        event({ name: "bot_post_submitted", anonymousId: "a", at }),
      ],
      window,
    );
    expect(funnel.steps.map((step) => step.visitors)).toEqual([2, 1, 1, 1, 0]);
    expect(funnel.steps[1]?.conversion).toBe(0.5);
    expect(funnel.steps[1]?.dropOff).toBe(0.5);
    expect(funnel.dropOffByStep).toEqual([
      { step: "district", entered: 0, abandoned: 1 },
      { step: "photos", entered: 1, abandoned: 0 },
    ]);
  });
});

describe("analytics readers", () => {
  test("skip malformed documents and read listing area", () => {
    expect(readTelemetryEvents(null)).toEqual([]);
    expect(readTelemetryEvents([{ name: "pageview" }])).toEqual([]);
    expect(listingAreaM2({ area_total: 62 })).toBe(62);
    expect(listingAreaM2({ house_area: "80" })).toBe(80);
    expect(listingAreaM2({ land_area: 6 })).toBeNull();
    expect(readMarketplaceRows([{ createdAt: NOW, price: 10, dealType: "rent", propertyType: "room", district: "", details: { area: 20 } }])).toEqual([
      { at: NOW, dealType: "rent", propertyType: "room", district: "unknown", price: 10, areaM2: 20 },
    ]);
    expect(readGrowthRows([{ createdAt: NOW, language: "ru", source: "telegram" }])).toEqual([
      { at: NOW, language: "ru", source: "telegram" },
    ]);
    expect(readBotUserCounts([{ _id: true, count: 2 }, { _id: false, count: 5 }])).toEqual({ active: 5, blocked: 2 });
  });

  test("caches a value for 60 seconds", async () => {
    clearAnalyticsCache();
    let calls = 0;
    const load = async () => {
      calls += 1;
      return calls;
    };
    expect(await withAnalyticsCache("traffic:7d", load, 1_000)).toBe(1);
    expect(await withAnalyticsCache("traffic:7d", load, 30_000)).toBe(1);
    expect(await withAnalyticsCache("traffic:7d", load, 61_000)).toBe(2);
  });
});
