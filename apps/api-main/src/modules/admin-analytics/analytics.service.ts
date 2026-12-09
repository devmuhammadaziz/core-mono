import { BotListingModel } from "../../models/BotListing";
import { TelemetryEventModel } from "../../models/TelemetryEvent";
import { UserModel } from "../../models/User";
import { buildBotFunnel, buildFunnel, buildGrowth, buildMarketplace, buildTraffic, buildVitals } from "./analytics.aggregate";
import { withAnalyticsCache } from "./analytics.cache";
import { resolveAnalyticsRange } from "./analytics.range";
import { readBotUserCounts, readGrowthRows, readMarketplaceRows, readTelemetryEvents } from "./analytics.read";

const EVENT_LIMIT = 50_000;

async function loadEvents(names: string[], from: Date, to: Date) {
  const docs: unknown = await TelemetryEventModel.find({
    name: { $in: names },
    at: { $gte: from, $lte: to },
  })
    .select({ name: 1, anonymousId: 1, path: 1, props: 1, at: 1 })
    .limit(EVENT_LIMIT)
    .lean();
  return readTelemetryEvents(docs);
}

function cacheKey(name: string, range: string | undefined): string {
  return `${name}:${range ?? "7d"}`;
}

export async function getTrafficAnalytics(range: string | undefined, now = new Date()) {
  const window = resolveAnalyticsRange(range, now);
  return withAnalyticsCache(cacheKey("traffic", range), async () => {
    const rows = await loadEvents(["pageview"], window.previousFrom, window.to);
    return buildTraffic(rows, window);
  });
}

export async function getFunnelAnalytics(range: string | undefined, now = new Date()) {
  const window = resolveAnalyticsRange(range, now);
  return withAnalyticsCache(cacheKey("funnel", range), async () => {
    const rows = await loadEvents(
      ["listing_view", "phone_reveal", "telegram_click", "message_sent"],
      window.from,
      window.to,
    );
    return buildFunnel(rows, window);
  });
}

export async function getVitalsAnalytics(range: string | undefined, now = new Date()) {
  const window = resolveAnalyticsRange(range, now);
  return withAnalyticsCache(cacheKey("vitals", range), async () => {
    const rows = await loadEvents(["vitals"], window.from, window.to);
    return buildVitals(rows, window);
  });
}

export async function getMarketplaceAnalytics(range: string | undefined, now = new Date()) {
  const window = resolveAnalyticsRange(range, now);
  return withAnalyticsCache(cacheKey("marketplace", range), async () => {
    const docs: unknown = await BotListingModel.find({ createdAt: { $gte: window.from, $lte: window.to } })
      .select({ createdAt: 1, dealType: 1, propertyType: 1, district: 1, price: 1, details: 1 })
      .limit(EVENT_LIMIT)
      .lean();
    return buildMarketplace(readMarketplaceRows(docs), window);
  });
}

export async function getGrowthAnalytics(range: string | undefined, now = new Date()) {
  const window = resolveAnalyticsRange(range, now);
  return withAnalyticsCache(cacheKey("growth", range), async () => {
    const [users, blocked]: [unknown, unknown] = await Promise.all([
      UserModel.find({
        $or: [
          { createdAt: { $gte: window.from, $lte: window.to } },
          { registeredAt: { $gte: window.from, $lte: window.to } },
        ],
      })
        .select({ createdAt: 1, registeredAt: 1, language: 1, source: 1 })
        .limit(EVENT_LIMIT)
        .lean(),
      UserModel.aggregate([
        { $match: { $or: [{ source: "telegram" }, { telegramId: { $type: "number" } }] } },
        { $group: { _id: "$isBlocked", count: { $sum: 1 } } },
      ]),
    ]);
    return buildGrowth(readGrowthRows(users), readBotUserCounts(blocked), window);
  });
}

export async function getBotFunnelAnalytics(range: string | undefined, now = new Date()) {
  const window = resolveAnalyticsRange(range, now);
  return withAnalyticsCache(cacheKey("bot-funnel", range), async () => {
    const rows = await loadEvents(
      [
        "bot_start",
        "bot_registered",
        "bot_post_started",
        "bot_post_step",
        "bot_post_abandoned",
        "bot_post_submitted",
        "bot_confirmed",
      ],
      window.from,
      window.to,
    );
    return buildBotFunnel(rows, window);
  });
}
