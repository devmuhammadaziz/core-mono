import { Elysia, t } from "elysia";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import { requestMeta } from "../../lib/request-meta";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import { getAppSettings, getPublicConfig, getRuntimeSettings, updateAppSettings } from "./settings.service";

const strict = { additionalProperties: false } as const;

const patchBody = t.Object(
  {
    maintenanceMode: t.Optional(t.Boolean()),
    maintenanceMessage: t.Optional(t.String({ maxLength: 300 })),
    registrationsOpen: t.Optional(t.Boolean()),
    listingsOpen: t.Optional(t.Boolean()),
    dailyPostLimit: t.Optional(t.Integer({ minimum: 1, maximum: 100 })),
    maxPendingPerUser: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
    bannerEnabled: t.Optional(t.Boolean()),
    bannerLevel: t.Optional(t.Union([t.Literal("info"), t.Literal("warning"), t.Literal("critical")])),
    bannerMessage: t.Optional(t.String({ maxLength: 300 })),
    bannerText: t.Optional(
      t.Object(
        {
          ru: t.Optional(t.String({ maxLength: 300 })),
          kk: t.Optional(t.String({ maxLength: 300 })),
          en: t.Optional(t.String({ maxLength: 300 })),
        },
        strict,
      ),
    ),
    telegramAlertsEnabled: t.Optional(t.Boolean()),
  },
  strict,
);

export const adminSettingsRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get("/settings", async () => {
    try {
      return { data: await getAppSettings() };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .patch(
    "/settings",
    async ({ body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        const data = await updateAppSettings(body, actor, requestMeta(request, server));
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: patchBody },
  );

export const publicConfigRoutes = new Elysia({ prefix: "/api/v1/public", normalize: false }).get(
  "/config",
  async ({ set }) => {
    set.headers["cache-control"] = "public, max-age=60";
    try {
      return { data: await getPublicConfig() };
    } catch (error) {
      return handleRouteError(error);
    }
  },
);

export const botRuntimeRoutes = new Elysia({ name: "bot-runtime-settings" })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .get("/runtime-settings", async () => {
    try {
      return { data: await getRuntimeSettings() };
    } catch (error) {
      return handleRouteError(error);
    }
  });
