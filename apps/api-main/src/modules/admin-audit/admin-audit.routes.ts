import { Elysia, t } from "elysia";
import { csvDownload } from "../../lib/csv";
import { requestMeta } from "../../lib/request-meta";
import { handleRouteError } from "../bot/bot.errors";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import { exportAuditLogs, listAuditLogs } from "./admin-audit.service";

const strict = { additionalProperties: false } as const;

const auditQuery = t.Object(
  {
    actor: t.Optional(t.String({ maxLength: 64 })),
    action: t.Optional(t.String({ maxLength: 64 })),
    targetType: t.Optional(t.String({ maxLength: 32 })),
    from: t.Optional(t.String({ maxLength: 40 })),
    to: t.Optional(t.String({ maxLength: 40 })),
    q: t.Optional(t.String({ maxLength: 80 })),
    cursor: t.Optional(t.String({ minLength: 1, maxLength: 80 })),
    limit: t.Optional(t.Numeric({ minimum: 1, maximum: 24 })),
  },
  strict,
);

export const adminAuditRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .get(
    "/audit/export.csv",
    async ({ query, admin, request, server }) => {
      try {
        const actor = assertAdmin(admin);
        const file = await exportAuditLogs(
          {
            actor: query.actor,
            action: query.action,
            targetType: query.targetType,
            from: query.from,
            to: query.to,
            q: query.q,
          },
          actor,
          requestMeta(request, server),
        );
        return csvDownload("audit.csv", file.csv, file.truncated);
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: auditQuery },
  )
  .get(
    "/audit",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 20;
        return await listAuditLogs({
          actor: query.actor,
          action: query.action,
          targetType: query.targetType,
          from: query.from,
          to: query.to,
          q: query.q,
          cursor: query.cursor,
          limit,
        });
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { query: auditQuery },
  );
