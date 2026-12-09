import { Elysia, t } from "elysia";
import { handleRouteError } from "../bot/bot.errors";
import { requireAdminPlugin } from "../../plugins/require-admin";
import { getMetricsOverview, getRouteMetrics, listErrorEvents } from "./admin-metrics.service";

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
      ]),
    ),
  },
  strict,
);

const errorsQuery = t.Object(
  {
    cursor: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
    limit: t.Optional(t.Numeric({ minimum: 1, maximum: 24 })),
  },
  strict,
);

export const adminMetricsRoutes = new Elysia({ prefix: "/api/v1/admin/metrics", normalize: false })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get(
    "/overview",
    async ({ query }) => {
      try {
        return { data: await getMetricsOverview(query.range) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  )
  .get(
    "/routes",
    async ({ query }) => {
      try {
        return await getRouteMetrics(query.range);
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: rangeQuery },
  )
  .get(
    "/errors",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 20;
        return await listErrorEvents({ cursor: query.cursor, limit });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: errorsQuery },
  );
