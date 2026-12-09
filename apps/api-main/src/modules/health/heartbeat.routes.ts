import { Elysia, t } from "elysia";
import { errorBody } from "../../lib/api-error";
import { botAuthPlugin } from "../bot/bot.auth";
import { handleRouteError } from "../bot/bot.errors";
import { acceptHeartbeat } from "./heartbeat.service";

const strict = { additionalProperties: false } as const;

const isoDate = t.String({
  minLength: 20,
  maxLength: 40,
  pattern: "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,6})?(?:Z|[+-]\\d{2}:\\d{2})$",
});

const heartbeatBody = t.Object(
  {
    version: t.String({ minLength: 1, maxLength: 32, pattern: "^[0-9A-Za-z][0-9A-Za-z._+-]{0,31}$" }),
    startedAt: isoDate,
    pollingOk: t.Boolean(),
    lastUpdateAt: t.Union([isoDate, t.Null()]),
    updatesLastMinute: t.Number({ minimum: 0, maximum: 1_000_000 }),
    errorsLastMinute: t.Number({ minimum: 0, maximum: 1_000_000 }),
    apiLatencyAvgMs: t.Number({ minimum: 0, maximum: 600_000 }),
    jobQueueDepth: t.Number({ minimum: 0, maximum: 1_000_000 }),
    lastTelegramOkAt: t.Union([isoDate, t.Null()]),
    lastTelegramError: t.Optional(t.Union([t.String({ maxLength: 300 }), t.Null()])),
    channelAdmin: t.Boolean(),
    groupOk: t.Boolean(),
    fsmStorage: t.String({ minLength: 1, maxLength: 32, pattern: "^[a-z0-9_-]{1,32}$" }),
  },
  strict,
);

export const heartbeatRoutes = new Elysia({ name: "bot-heartbeat" })
  .use(botAuthPlugin)
  .onError(({ code, set }) => {
    if (code === "VALIDATION" || code === "PARSE") {
      set.status = 422;
      return errorBody("VALIDATION_ERROR", "Request validation failed");
    }
  })
  .post(
    "/heartbeat",
    async ({ body }) => {
      try {
        const stored = await acceptHeartbeat(body);
        return { data: { accepted: true, receivedAt: stored.receivedAt } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: heartbeatBody },
  );
