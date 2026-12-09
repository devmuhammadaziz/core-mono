import { Elysia, status, t } from "elysia";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import { requestMeta } from "../../lib/request-meta";
import { validationPlugin } from "../../lib/validation";
import { handleRouteError } from "../bot/bot.errors";
import {
  cancelBroadcast,
  createBroadcast,
  deleteBroadcast,
  getBroadcast,
  listBroadcasts,
  listRecipients,
  previewBroadcast,
  recordBroadcastProgress,
  sendBroadcast,
  testBroadcast,
  updateBroadcast,
} from "./broadcasts.service";

const strict = { additionalProperties: false } as const;
const idParam = t.Object({ id: t.String({ pattern: "^[a-fA-F0-9]{24}$" }) });
const audience = t.Union([
  t.Literal("all"),
  t.Literal("telegram"),
  t.Literal("landlords"),
  t.Literal("staff"),
]);

const writeBody = {
  title: t.String({ minLength: 1, maxLength: 120 }),
  bodyHtml: t.String({ minLength: 1, maxLength: 8000 }),
  audience,
  scheduledAt: t.Optional(t.String({ maxLength: 40 })),
};

export const adminBroadcastRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .use(validationPlugin)
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get(
    "/broadcasts",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 20;
        return await listBroadcasts({ cursor: query.cursor, limit });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      query: t.Object(
        {
          cursor: t.Optional(t.String({ maxLength: 80 })),
          limit: t.Optional(t.Numeric({ minimum: 1, maximum: 24 })),
        },
        strict,
      ),
    },
  )
  .post(
    "/broadcasts",
    async ({ body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        const data = await createBroadcast(body, actor, requestMeta(request, server));
        return status(201, { data });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: t.Object(writeBody, strict) },
  )
  .get(
    "/broadcasts/:id",
    async ({ params }) => {
      try {
        return { data: await getBroadcast(params.id) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .patch(
    "/broadcasts/:id",
    async ({ params, body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return { data: await updateBroadcast(params.id, body, actor, requestMeta(request, server)) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      body: t.Object(
        {
          title: t.Optional(t.String({ minLength: 1, maxLength: 120 })),
          bodyHtml: t.Optional(t.String({ minLength: 1, maxLength: 8000 })),
          audience: t.Optional(audience),
          scheduledAt: t.Optional(t.Union([t.String({ maxLength: 40 }), t.Null()])),
        },
        strict,
      ),
    },
  )
  .delete(
    "/broadcasts/:id",
    async ({ params, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        await deleteBroadcast(params.id, actor, requestMeta(request, server));
        return { data: { deleted: true } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .post(
    "/broadcasts/:id/preview-audience",
    async ({ params }) => {
      try {
        return { data: await previewBroadcast(params.id) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .post(
    "/broadcasts/:id/test",
    async ({ params, body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return {
          data: await testBroadcast(params.id, body.telegramId, actor, requestMeta(request, server)),
        };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      body: t.Object({ telegramId: t.Integer({ minimum: 1, maximum: 9_999_999_999_999 }) }, strict),
    },
  )
  .post(
    "/broadcasts/:id/send",
    async ({ params, body, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return {
          data: await sendBroadcast(params.id, body.confirmCount, actor, requestMeta(request, server)),
        };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      body: t.Object({ confirmCount: t.Integer({ minimum: 0, maximum: 1_000_000 }) }, strict),
    },
  )
  .post(
    "/broadcasts/:id/cancel",
    async ({ params, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        return { data: await cancelBroadcast(params.id, actor, requestMeta(request, server)) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  );

export const botBroadcastRoutes = new Elysia({ name: "bot-broadcasts" })
  .use(validationPlugin)
  .get(
    "/broadcasts/:id",
    async ({ params }) => {
      try {
        return { data: await getBroadcast(params.id) };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: idParam },
  )
  .get(
    "/broadcasts/:id/recipients",
    async ({ params, query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 50;
        return await listRecipients(params.id, query.cursor, limit);
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      query: t.Object(
        {
          cursor: t.Optional(t.String({ maxLength: 80 })),
          limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
        },
        strict,
      ),
    },
  )
  .post(
    "/broadcasts/:id/progress",
    async ({ params, body }) => {
      try {
        return {
          data: await recordBroadcastProgress(params.id, body.sentDelta, body.failedDelta, body.done ?? false),
        };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    {
      params: idParam,
      body: t.Object(
        {
          sentDelta: t.Integer({ minimum: 0, maximum: 1000 }),
          failedDelta: t.Integer({ minimum: 0, maximum: 1000 }),
          done: t.Optional(t.Boolean()),
        },
        strict,
      ),
    },
  );
