import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { swagger } from "@elysiajs/swagger";
import { connectDb } from "./config/db";
import { healthRoutes } from "./routes/health";
import { authRoutes } from "./routes/auth";
import { postsRoutes } from "./routes/posts";
import { usersRoutes } from "./routes/users";
import { adminRoutes } from "./routes/admin";
import { adminUsersRoutes } from "./modules/admin/admin.users.routes";
import { botRoutes } from "./modules/bot";

const PORT = Number(process.env.PORT ?? 8000);
const MONGODB_URI =
  process.env.MONGODB_URI ?? "mongodb://localhost:27017/steppe_db";
const CORS_ORIGINS = (
  process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:4000"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

await connectDb(MONGODB_URI);
console.log(`[api-main] MongoDB connected (${MONGODB_URI})`);

const app = new Elysia()
  .use(
    cors({
      origin: CORS_ORIGINS,
      credentials: true,
    })
  )
  .use(
    swagger({
      documentation: {
        info: {
          title: "Steppe API",
          version: "0.1.0",
          description: "Kazakhstan rental / listing platform API",
        },
      },
    })
  )
  .use(healthRoutes)
  .use(authRoutes)
  .use(postsRoutes)
  .use(usersRoutes)
  .use(adminRoutes)
  .use(botRoutes)
  .use(adminUsersRoutes)
  .listen(PORT);

console.log(`[api-main] listening on http://localhost:${app.server?.port}`);

export type App = typeof app;
