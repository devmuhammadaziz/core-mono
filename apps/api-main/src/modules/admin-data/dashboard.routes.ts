import { Elysia, t } from "elysia";
import { requireAdminPlugin } from "../../plugins/require-admin";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import { getAdminDashboard } from "./dashboard.service";

const strict = { additionalProperties: false } as const;

export const adminDashboardRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get(
    "/stats/dashboard",
    async ({ query }) => {
      try {
        return { data: await getAdminDashboard(query.range ?? "7d") };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      query: t.Object(
        {
          range: t.Optional(t.Union([t.Literal("7d"), t.Literal("30d"), t.Literal("90d")])),
        },
        strict,
      ),
    },
  );
