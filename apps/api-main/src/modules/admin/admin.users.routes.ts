import { Elysia, t } from "elysia";
import { csvDownload } from "../../lib/csv";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import { requestMeta } from "../../lib/request-meta";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import {
  exportAdminUsers,
  getAdminUser,
  getAdminUserStats,
  listAdminUsers,
  notifyUser,
  revealUserPhone,
  setUserBlocked,
} from "./admin.users.service";

const strict = { additionalProperties: false } as const;
const idParam = t.Object({ id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }) });

export const adminUsersRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get("/users/stats", async () => {
    try {
      return { data: await getAdminUserStats() };
    } catch (error) {
      return handleRouteError(error);
    }
  })
  .get(
    "/users/export.csv",
    async ({ query, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        const file = await exportAdminUsers(query.q, actor, requestMeta(request, server));
        return csvDownload("users.csv", file.csv, file.truncated);
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: t.Object({ q: t.Optional(t.String({ maxLength: 80 })) }, strict) },
  )
  .get(
    "/users",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 20;
        return await listAdminUsers({ q: query.q, cursor: query.cursor, limit });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      query: t.Object(
        {
          q: t.Optional(t.String({ maxLength: 80 })),
          cursor: t.Optional(t.String({ maxLength: 80 })),
          limit: t.Optional(t.Numeric({ minimum: 1, maximum: 24 })),
        },
        strict,
      ),
    },
  )
  .get(
    "/users/:id",
    async ({ params }) => {
      try {
        return { data: await getAdminUser(params.id) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .post(
    "/users/:id/reveal-phone",
    async ({ params, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return { data: { phone: await revealUserPhone(params.id, actor, requestMeta(request, server)) } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .patch(
    "/users/:id",
    async ({ params, body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return {
          data: await setUserBlocked(params.id, body.isBlocked, actor, requestMeta(request, server)),
        };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam, body: t.Object({ isBlocked: t.Boolean() }, strict) },
  )
  .post(
    "/users/:id/notify",
    async ({ params, body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return { data: await notifyUser(params.id, body.message, actor, requestMeta(request, server)) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      body: t.Object({ message: t.String({ minLength: 1, maxLength: 1000 }) }, strict),
    },
  );
