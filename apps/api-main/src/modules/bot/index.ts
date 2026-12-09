import { Elysia } from "elysia";
import { botAuthPlugin } from "./bot.auth";
import { botListingsRoutes } from "./bot.listings.routes";
import { botUsersRoutes } from "./bot.users.routes";

export const botRoutes = new Elysia({ prefix: "/api/v1/bot" })
  .use(botAuthPlugin)
  .use(botUsersRoutes)
  .use(botListingsRoutes);