import { Elysia } from "elysia";
import { env } from "../../config/env";
import { errorBody } from "../../lib/api-error";
import { handleRouteError } from "../bot/bot.errors";
import { collectBody } from "./telemetry.schema";
import { collectTelemetry } from "./telemetry.service";
import {
  contentLengthTooLarge,
  isBotUserAgent,
  isDoNotTrack,
  originAllowed,
  payloadTooLarge,
  readClientAddress,
  telemetryIpLimiter,
} from "./telemetry.policy";
import type { CollectEventInput } from "./telemetry.map";

const COLLECT_PATH = "/api/v1/telemetry/collect";

function isCollectPath(request: Request): boolean {
  try {
    return new URL(request.url).pathname === COLLECT_PATH;
  } catch {
    return false;
  }
}

function applyCollectCors(set: { headers: Record<string, string | number> }, origin: string | null, allowed: boolean): void {
  set.headers.vary = "Origin";
  set.headers["access-control-allow-origin"] = allowed && origin ? env.USER_WEB_URL : "null";
}

export const telemetryRoutes = new Elysia({ prefix: "/api/v1/telemetry", normalize: false })
  .onRequest(({ request, set }) => {
    if (!isCollectPath(request)) return;
    const origin = request.headers.get("origin");
    const allowed = originAllowed(origin, env.USER_WEB_URL);
    applyCollectCors(set, origin, allowed);
    if (!allowed) {
      set.status = 403;
      return errorBody("FORBIDDEN", "Origin is not allowed");
    }
    if (request.method === "OPTIONS") {
      set.headers["access-control-allow-methods"] = "POST, OPTIONS";
      set.headers["access-control-allow-headers"] = "content-type";
      set.headers["access-control-max-age"] = "600";
      set.status = 204;
      return new Response(null, { status: 204 });
    }
    if (request.method === "POST" && contentLengthTooLarge(request.headers.get("content-length"))) {
      set.status = 413;
      return errorBody("PAYLOAD_TOO_LARGE", "Body exceeds 8 KB");
    }
  })
  .onError(({ code, set }) => {
    if (code === "VALIDATION" || code === "PARSE") {
      set.status = 422;
      return errorBody("VALIDATION_ERROR", "Request validation failed");
    }
  })
  .post(
    "/collect",
    async ({ body, request, server, set }) => {
      try {
        const origin = request.headers.get("origin");
        const allowed = originAllowed(origin, env.USER_WEB_URL);
        applyCollectCors(set, origin, allowed);
        const encoded = JSON.stringify(body);
        if (payloadTooLarge(encoded)) {
          set.status = 413;
          return errorBody("PAYLOAD_TOO_LARGE", "Body exceeds 8 KB");
        }
        if (!allowed) {
          set.status = 403;
          return errorBody("FORBIDDEN", "Origin is not allowed");
        }

        const userAgent = request.headers.get("user-agent") ?? "";
        if (isBotUserAgent(userAgent)) {
          set.status = 204;
          return;
        }
        if (isDoNotTrack(request.headers.get("dnt"))) {
          set.status = 204;
          return;
        }

        const ip = readClientAddress(server?.requestIP?.(request)?.address);
        if (!telemetryIpLimiter.allow(ip)) {
          set.status = 429;
          return errorBody("RATE_LIMITED", "Too many requests");
        }

        const accepted = await collectTelemetry(body.events as CollectEventInput[], ip, userAgent);
        return { data: { accepted } };
      } catch (error) {
        return handleRouteError(error);
      }
    },
    { body: collectBody },
  );
