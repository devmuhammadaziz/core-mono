import { Elysia } from "elysia";
import { handleRouteError } from "./bot.errors";
import {
  patchUserBodySchema,
  registerUserBodySchema,
  telegramIdParamSchema,
  upsertUserBodySchema,
  userListingsQuerySchema,
} from "./bot.schema";
import {
  getTelegramUser,
  getTelegramUserListings,
  patchTelegramUser,
  registerTelegramUser,
  upsertTelegramUser,
} from "./bot.users.service";

export const botUsersRoutes = new Elysia()
  .post(
    "/users/upsert",
    async ({ body }) => {
      try {
        const data = await upsertTelegramUser({
          telegramId: body.telegramId,
          username: body.username ?? undefined,
          firstName: body.firstName ?? undefined,
          lastName: body.lastName ?? undefined,
        });
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: upsertUserBodySchema }
  )
  .post(
    "/users/:telegramId/register",
    async ({ params, body }) => {
      try {
        const data = await registerTelegramUser(
          Number(params.telegramId),
          body.phone,
          body.language
        );
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: telegramIdParamSchema, body: registerUserBodySchema }
  )
  .patch(
    "/users/:telegramId",
    async ({ params, body }) => {
      try {
        const data = await patchTelegramUser(Number(params.telegramId), body);
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: telegramIdParamSchema, body: patchUserBodySchema }
  )
  .get(
    "/users/:telegramId",
    async ({ params }) => {
      try {
        const data = await getTelegramUser(Number(params.telegramId));
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: telegramIdParamSchema }
  )
  .get(
    "/users/:telegramId/listings",
    async ({ params, query }) => {
      try {
        const limit = query.limit !== undefined ? Number(query.limit) : 10;
        const data = await getTelegramUserListings(
          Number(params.telegramId),
          limit
        );
        return { data };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { params: telegramIdParamSchema, query: userListingsQuerySchema }
  );
