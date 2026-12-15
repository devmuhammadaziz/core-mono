import { Elysia } from "elysia";
import { botBroadcastRoutes } from "../broadcasts/broadcasts.routes";
import { heartbeatRoutes } from "../health/heartbeat.routes";
import { botJobsRoutes } from "../jobs/jobs.routes";
import { botPhotosRoutes } from "../media/media.routes";
import { botRuntimeRoutes } from "../settings/settings.routes";
import { botAuthPlugin } from "./bot.auth";
import { botEventsRoutes } from "./bot.events.routes";
import { botListingsRoutes } from "./bot.listings.routes";
import { botSupportRoutes } from "./bot.support.routes";
import { botUsersRoutes } from "./bot.users.routes";

export const botRoutes = new Elysia({ prefix: "/api/v1/bot" })
  .use(botAuthPlugin)
  .use(botUsersRoutes)
  .use(botSupportRoutes)
  .use(botListingsRoutes)
  .use(botPhotosRoutes)
  .use(botJobsRoutes)
  .use(botRuntimeRoutes)
  .use(botBroadcastRoutes)
  .use(botEventsRoutes)
  .use(heartbeatRoutes);
