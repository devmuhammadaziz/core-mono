import { Elysia, t } from "elysia";
import { handleRouteError } from "../bot/bot.errors";
import { adminApiKeyPlugin } from "./admin.auth";
import { getAdminUserStats, listAdminUsers } from "./admin.users.service";

export const adminUsersRoutes = new Elysia({ prefix: "/api/v1/admin" })
  .use(adminApiKeyPlugin)
  .get("/users/stats", async () => {
    try {
      const data = await getAdminUserStats();
      return { data };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .get(
    "/users",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 20;
        const data = await listAdminUsers({
          q: query.q,
          cursor: query.cursor,
          limit,
        });
        return data;
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      query: t.Object({
        q: t.Optional(t.String()),
        cursor: t.Optional(t.String()),
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 24 })),
      }),
    }
  );
