import { Elysia } from "elysia";
import type { HealthResponse } from "@core/shared-types";
import { getDatabaseStatus } from "../config/db";

export const healthRoutes = new Elysia().get("/health", (): HealthResponse => {
  const database = getDatabaseStatus();

  return {
    status: database === "connected" ? "ok" : "degraded",
    database,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  };
});
