import { Elysia, status } from "elysia";
import { errorBody } from "../../lib/api-error";
import { handleRouteError } from "./bot.errors";
import { botEventsBody } from "../telemetry/telemetry.schema";
import { collectBotEvents } from "../telemetry/telemetry.service";
import type { BotEventInput, BotEventType } from "../telemetry/telemetry.map";

const BOT_TYPES = new Set<BotEventType>([
  "start",
  "registered",
  "post_started",
  "post_step",
  "post_abandoned",
  "post_submitted",
  "confirmed",
]);

function isBotType(value: string): value is BotEventType {
  return BOT_TYPES.has(value as BotEventType);
}

export const botEventsRoutes = new Elysia({ name: "bot-events" })
  .onError(({ code, set }) => {
    if (code === "VALIDATION" || code === "PARSE") {
      set.status = 422;
      return errorBody("VALIDATION_ERROR", "Request validation failed");
    }
  })
  .post(
    "/events",
    async ({ body }) => {
      try {
        const events: BotEventInput[] = [];
        for (const event of body.events) {
          if (!isBotType(event.type) || !Number.isInteger(event.telegramId)) {
            return status(422, errorBody("VALIDATION_ERROR", "Request validation failed"));
          }
          const at = new Date(event.at);
          if (Number.isNaN(at.getTime())) {
            return status(422, errorBody("VALIDATION_ERROR", "Request validation failed"));
          }
          events.push({
            type: event.type,
            telegramId: event.telegramId,
            at,
            ...(event.step ? { step: event.step } : {}),
          });
        }
        const accepted = await collectBotEvents(events);
        return { data: { accepted } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: botEventsBody },
  );
