import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { env } from "./config/env";
import { connectDb } from "./config/db";
import { healthRoutes } from "./routes/health";
import { authRoutes } from "./routes/auth";
import { postsRoutes } from "./routes/posts";
import { usersRoutes } from "./routes/users";
import { adminRoutes } from "./routes/admin";
import { adminUsersRoutes } from "./modules/admin/admin.users.routes";
import { adminAuthRoutes } from "./modules/admin-auth/admin-auth.routes";
import { userAuthRoutes } from "./modules/user-auth/user-auth.routes";
import { publicListingsRoutes } from "./modules/listings/listings.routes";
import { adminSupportRoutes } from "./modules/support/support.routes";
import { seedDefaultAdmin } from "./modules/admin-auth/admin-auth.service";
import { adminAuditRoutes } from "./modules/admin-audit/admin-audit.routes";
import { adminDashboardRoutes } from "./modules/admin-data/dashboard.routes";
import { adminListingsRoutes } from "./modules/admin-data/admin-listings.routes";
import { adminSearchRoutes } from "./modules/admin-data/admin-search.routes";
import { adminMetricsRoutes } from "./modules/admin-metrics/admin-metrics.routes";
import { adminBroadcastRoutes } from "./modules/broadcasts/broadcasts.routes";
import {
  adminMediaRoutes,
  internalMediaRoutes,
  publicMediaRoutes,
} from "./modules/media/media.routes";
import { adminStorageRoutes } from "./modules/media/admin-storage.routes";
import { startMediaJobs } from "./modules/media/media.jobs";
import { adminSettingsRoutes, publicConfigRoutes } from "./modules/settings/settings.routes";
import { metricsPlugin } from "./plugins/metrics";
import { botRoutes } from "./modules/bot";
import { healthAdminRoutes } from "./modules/health/health.routes";
import { startHealthPoller } from "./modules/health/health.poller";
import { telemetryRoutes } from "./modules/telemetry/telemetry.routes";
import { adminAnalyticsRoutes } from "./modules/admin-analytics/analytics.routes";

function redactMongoUri(uri: string): string {
  return uri.replace(/\/\/[^@/]+@/, "//***@");
}

await connectDb(env.MONGODB_URI);
console.log(`[api-main] MongoDB connected (${redactMongoUri(env.MONGODB_URI)})`);
await seedDefaultAdmin();

const app = new Elysia({ normalize: false }).use(telemetryRoutes).use(
  cors({
    origin: [...env.corsOrigins],
    credentials: true,
    allowedHeaders: [
      "content-type",
      "authorization",
      "x-service-token",
      "x-internal-key",
      "x-requested-with",
    ],
  }),
);

if (env.NODE_ENV === "development") {
  app.use(
    swagger({
      documentation: {
        info: {
          title: "Jayla API",
          version: "0.1.0",
          description: "Jayla rental marketplace API",
        },
      },
    }),
  );
}

app
  .use(metricsPlugin)
  .use(healthRoutes)
  .use(authRoutes)
  .use(userAuthRoutes)
  .use(publicListingsRoutes)
  .use(publicMediaRoutes)
  .use(internalMediaRoutes)
  .use(postsRoutes)
  .use(usersRoutes)
  .use(adminRoutes)
  .use(botRoutes)
  .use(adminAuthRoutes)
  .use(adminSupportRoutes)
  .use(adminUsersRoutes)
  .use(adminSettingsRoutes)
  .use(adminBroadcastRoutes)
  .use(adminDashboardRoutes)
  .use(adminListingsRoutes)
  .use(adminSearchRoutes)
  .use(adminMediaRoutes)
  .use(adminStorageRoutes)
  .use(publicConfigRoutes)
  .use(adminMetricsRoutes)
  .use(adminAnalyticsRoutes)
  .use(adminAuditRoutes)
  .use(healthAdminRoutes)
  .listen(env.PORT);

console.log(`[api-main] listening on http://localhost:${app.server?.port}`);

setTimeout(() => {
  startHealthPoller();
  startMediaJobs();
}, 0);

export type App = typeof app;
