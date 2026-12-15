import { Elysia, t } from "elysia";
import { createSupportMessage } from "../user-auth/user-auth.service";
import { handleRouteError } from "./bot.errors";

const strict = { additionalProperties: false } as const;

export const botSupportRoutes = new Elysia({ name: "bot-support", normalize: false }).post(
  "/support",
  async ({ body }) => {
    try {
      const data = await createSupportMessage({
        userId: body.userId,
        telegramId: body.telegramId,
        telegramUsername: body.telegramUsername,
        telegramChatId: body.telegramChatId,
        phone: body.phone,
        name: body.name,
        reason: body.reason,
        message: body.message,
        source: "telegram",
      });
      return { data };
    } catch (error) {
      return handleRouteError(error);
    }
  },
  {
    body: t.Object(
      {
        telegramId: t.Number({ minimum: 1 }),
        telegramChatId: t.Optional(t.Number()),
        telegramUsername: t.Optional(t.String({ maxLength: 64 })),
        userId: t.Optional(t.String({ minLength: 24, maxLength: 24 })),
        phone: t.Optional(t.String({ maxLength: 20 })),
        name: t.Optional(t.String({ maxLength: 120 })),
        reason: t.String({ minLength: 2, maxLength: 120 }),
        message: t.String({ minLength: 5, maxLength: 1000 }),
      },
      strict,
    ),
  },
);
