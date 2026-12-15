import { Elysia, status, t } from "elysia";
import { ApiError, errorBody } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import { assertAdmin, requireAdminPlugin } from "../../plugins/require-admin";
import { handleRouteError } from "../bot/bot.errors";
import { isHealthRange, isHealthService } from "./health.constants";
import { runHealthCheck } from "./health.poller";
import { getHealthHistory, getHealthOverview, listAlerts, listIncidents, markAlertsRead } from "./health.service";

const strict = { additionalProperties: false } as const;

const historyQuery = t.Object({
  service: t.String({ minLength: 1, maxLength: 64 }),
  range: t.Optional(t.String({ minLength: 2, maxLength: 3 })),
});

const incidentQuery = t.Object({
  status: t.Optional(
    t.Union([t.Literal("open"), t.Literal("acknowledged"), t.Literal("resolved")]),
  ),
  cursor: t.Optional(t.String({ minLength: 8, maxLength: 200 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
});

const alertQuery = t.Object({
  status: t.Optional(
    t.Union([t.Literal("open"), t.Literal("acknowledged"), t.Literal("resolved")]),
  ),
  cursor: t.Optional(t.String({ minLength: 8, maxLength: 200 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50 })),
});

const readBody = t.Object(
  {
    ids: t.Optional(
      t.Array(t.String({ minLength: 24, maxLength: 24, pattern: "^[a-fA-F0-9]{24}$" }), { maxItems: 100 }),
    ),
  },
  strict,
);

function clientAddress(server: unknown, request: Request): string {
  try {
    if (!server || typeof server !== "object" || !("requestIP" in server)) return "unknown";
    const requestIP = (server as { requestIP?: (req: Request) => { address?: string } | null }).requestIP;
    const address = requestIP?.(request)?.address;
    return address ? address.slice(0, 64) : "unknown";
  } catch {
    return "unknown";
  }
}

function fail(error: unknown) {
  if (error instanceof ApiError) return handleRouteError(error);
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  console.error("[health] admin request failed:", message);
  if (stack) console.error(stack);
  return status(500, errorBody("INTERNAL_ERROR", "Unexpected server error"));
}

export const healthAdminRoutes = new Elysia({ prefix: "/api/v1/admin", normalize: false, name: "admin-health" })
  .onBeforeHandle(({ set }) => {
    set.headers["cache-control"] = "no-store";
  })
  .use(requireAdminPlugin())
  .onError(({ code, set }) => {
    if (code === "VALIDATION" || code === "PARSE") {
      set.status = 422;
      return errorBody("VALIDATION_ERROR", "Request validation failed");
    }
  })
  .get("/health/overview", async () => {
    try {
      return { data: await getHealthOverview() };
    } catch (error) {
      return fail(error);
    }
  })
  .get(
    "/health/history",
    async ({ query }) => {
      try {
        if (!isHealthService(query.service)) {
          return status(400, errorBody("VALIDATION_ERROR", "Request validation failed"));
        }
        const range = query.range ?? "24h";
        if (!isHealthRange(range)) {
          return status(400, errorBody("VALIDATION_ERROR", "Request validation failed"));
        }
        return await getHealthHistory(query.service, range);
      } catch (error) {
        return fail(error);
      }
    },
    { query: historyQuery },
  )
  .get(
    "/health/incidents",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 24;
        return await listIncidents({ status: query.status, cursor: query.cursor, limit });
      } catch (error) {
        return fail(error);
      }
    },
    { query: incidentQuery },
  )
  .post("/health/check-now", async ({ admin, request, server }) => {
    try {
      const current = assertAdmin(admin);
      await runHealthCheck();
      const data = await getHealthOverview();
      try {
        await writeAuditLog({
          actorId: current.id,
          actorName: current.username,
          action: "health.check",
          targetType: "health",
          ip: clientAddress(server, request),
          userAgent: request.headers.get("user-agent") ?? undefined,
          meta: { state: data.state },
        });
      } catch (auditError) {
        const message = auditError instanceof Error ? auditError.message : String(auditError);
        console.error("[health] audit log skipped:", message);
      }
      return { data };
    } catch (error) {
      return fail(error);
    }
  })
  .get(
    "/alerts",
    async ({ query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 24;
        return await listAlerts({ status: query.status, cursor: query.cursor, limit });
      } catch (error) {
        return fail(error);
      }
    },
    { query: alertQuery },
  )
  .post(
    "/alerts/read",
    async ({ admin, body, request, server }) => {
      try {
        const current = assertAdmin(admin);
        const updated = await markAlertsRead(body.ids);
        await writeAuditLog({
          actorId: current.id,
          actorName: current.username,
          action: "alerts.read",
          targetType: "alert",
          ip: clientAddress(server, request),
          userAgent: request.headers.get("user-agent") ?? undefined,
          meta: { updated },
        });
        return { data: { updated } };
      } catch (error) {
        return fail(error);
      }
    },
    { body: readBody },
  );
