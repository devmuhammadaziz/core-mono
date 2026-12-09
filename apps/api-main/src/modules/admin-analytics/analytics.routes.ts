import { Elysia, t } from "elysia";
import { handleRouteError } from "../bot/bot.errors";
import { requireAdminPlugin } from "../../plugins/require-admin";
import {
  getBotFunnelAnalytics,
  getFunnelAnalytics,
  getGrowthAnalytics,
  getMarketplaceAnalytics,
  getTrafficAnalytics,
  getVitalsAnalytics,
} from "./analytics.service";

const strict = { additionalProperties: false } as const;

const rangeQuery = t.Object(
  {
    range: t.Optional(
      t.Union([
        t.Literal("1h"),
        t.Literal("6h"),
        t.Literal("24h"),
        t.Literal("7d"),
        t.Literal("30d"),
        t.Literal("90d"),
      ]),
    ),
  },
  strict,
);

function cached(set: { headers: Record<string, string | number> }): void {
  set.headers["cache-control"] = "private, max-age=60";
}

export const adminAnalyticsRoutes = new Elysia({ prefix: "/api/v1/admin/analytics", normalize: false })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get(
    "/traffic",
    async ({ query, set }) => {
      try {
        const data = await getTrafficAnalytics(query.range);
        cached(set);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  )
  .get(
    "/funnel",
    async ({ query, set }) => {
      try {
        const data = await getFunnelAnalytics(query.range);
        cached(set);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  )
  .get(
    "/vitals",
    async ({ query, set }) => {
      try {
        const data = await getVitalsAnalytics(query.range);
        cached(set);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  )
  .get(
    "/marketplace",
    async ({ query, set }) => {
      try {
        const data = await getMarketplaceAnalytics(query.range);
        cached(set);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  )
  .get(
    "/growth",
    async ({ query, set }) => {
      try {
        const data = await getGrowthAnalytics(query.range);
        cached(set);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  )
  .get(
    "/bot-funnel",
    async ({ query, set }) => {
      try {
        const data = await getBotFunnelAnalytics(query.range);
        cached(set);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  );
