import { Elysia, t } from "elysia";
import { requireAdminPlugin } from "../../plugins/require-admin";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import { adminSearch } from "./admin-search.service";

const strict = { additionalProperties: false } as const;

export const adminSearchRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get(
    "/search",
    async ({ query }) => {
      try {
        return { data: await adminSearch(query.q) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: t.Object({ q: t.String({ minLength: 1, maxLength: 80 }) }, strict) },
  );
