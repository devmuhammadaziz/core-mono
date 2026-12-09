import { createHash } from "node:crypto";
import { Elysia, StatusMap } from "elysia";
import { env } from "../config/env";
import { ApiError } from "../lib/api-error";
import {
  metricsRecorder,
  normalizeMethod,
  observeSample,
  resolveRouteTemplate,
  type PendingError,
} from "../lib/metrics-record";
import { ErrorEventModel } from "../models/ErrorEvent";
import { MetricMinuteModel } from "../models/MetricMinute";

const FLUSH_MS = 30_000;
const startedAt = new WeakMap<Request, number>();

const ELYSIA_ERROR_STATUS: Record<string, number> = {
  NOT_FOUND: 404,
  VALIDATION: 422,
  PARSE: 400,
  INVALID_COOKIE_SIGNATURE: 400,
  INVALID_FILE_TYPE: 422,
  INTERNAL_SERVER_ERROR: 500,
  UNKNOWN: 500,
};

function coerceStatus(value: unknown): number | undefined {
  if (typeof value === "number" && value >= 100 && value < 600) {
    return Math.trunc(value);
  }
  if (typeof value === "string") {
    if (Object.prototype.hasOwnProperty.call(StatusMap, value)) {
      const mapped = StatusMap[value as keyof typeof StatusMap];
      if (typeof mapped === "number") {
        return mapped;
      }
    }
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 100 && parsed < 600) {
      return Math.trunc(parsed);
    }
  }
  return undefined;
}

function readStatus(setStatus: unknown, responseValue: unknown): number {
  const fromSet = coerceStatus(setStatus);
  if (fromSet !== undefined) {
    return fromSet;
  }
  if (responseValue && typeof responseValue === "object" && "code" in responseValue) {
    const fromBody = coerceStatus((responseValue as { code: unknown }).code);
    if (fromBody !== undefined) {
      return fromBody;
    }
  }
  return 200;
}

function redactMessage(value: string): string {
  const cleaned = value
    .replace(/[\r\n\0]/g, " ")
    .replace(/bearer\s+\S+/gi, "bearer [redacted]")
    .replace(/\+\d{8,15}/g, "[phone]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
  return cleaned || "Error";
}

function clipLabel(value: string | undefined, max: number): string | undefined {
  if (!value) {
    return undefined;
  }
  const cleaned = value.replace(/[^\w.-]/g, "").slice(0, max);
  return cleaned || undefined;
}

function safeRequestId(value: string | null): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  return /^[A-Za-z0-9_-]{1,64}$/.test(trimmed) ? trimmed : undefined;
}

function recordThrown(input: {
  request: Request;
  path: string;
  route: string;
  store: unknown;
  code: string;
  error: unknown;
  setStatus: unknown;
}): void {
  const status =
    input.error instanceof ApiError
      ? input.error.status
      : (coerceStatus(input.setStatus) ?? ELYSIA_ERROR_STATUS[input.code] ?? 500);
  const message = redactMessage(input.error instanceof Error ? input.error.message : "Unexpected server error");
  const path = resolveRouteTemplate({
    store: input.store,
    route: input.route,
    path: input.path || new URL(input.request.url).pathname,
  }).slice(0, 200);
  const method = normalizeMethod(input.request.method);
  const name = input.error instanceof Error ? clipLabel(input.error.name, 80) : undefined;
  const code =
    input.error instanceof ApiError ? clipLabel(input.error.code, 64) ?? "ERROR" : clipLabel(input.code, 64) ?? "UNKNOWN";
  const requestId = safeRequestId(input.request.headers.get("x-request-id"));
  const fingerprint = createHash("sha256")
    .update(`${name ?? ""}|${code}|${method}|${path}|${status}|${message.slice(0, 120)}`)
    .digest("hex")
    .slice(0, 32);

  const event: PendingError = {
    at: new Date(),
    message,
    code,
    path,
    method,
    status,
    fingerprint,
  };
  if (name) {
    event.name = name;
  }
  if (requestId) {
    event.requestId = requestId;
  }
  metricsRecorder.pushError(event);
}

let indexSync: Promise<void> | undefined;

function ensureMetricIndexes(): Promise<void> {
  if (!indexSync) {
    indexSync = MetricMinuteModel.syncIndexes()
      .then(() => undefined)
      .catch((error: unknown) => {
        indexSync = undefined;
        throw error;
      });
  }
  return indexSync;
}

function errorDocument(event: PendingError): {
  at: Date;
  message: string;
  name?: string;
  code?: string;
  path?: string;
  method?: string;
  status?: number;
  requestId?: string;
  fingerprint?: string;
} {
  return {
    at: event.at,
    message: event.message,
    ...(event.name ? { name: event.name } : {}),
    ...(event.code ? { code: event.code } : {}),
    ...(event.path ? { path: event.path } : {}),
    ...(event.method ? { method: event.method } : {}),
    ...(event.status !== undefined ? { status: event.status } : {}),
    ...(event.requestId ? { requestId: event.requestId } : {}),
    ...(event.fingerprint ? { fingerprint: event.fingerprint } : {}),
  };
}

async function pruneErrorEvents(): Promise<void> {
  const stale = await ErrorEventModel.find({})
    .sort({ at: -1, _id: -1 })
    .skip(500)
    .limit(500)
    .select({ _id: 1 })
    .lean();
  if (stale.length === 0) {
    return;
  }
  await ErrorEventModel.deleteMany({ _id: { $in: stale.map((doc) => doc._id) } });
}

export async function flushMetrics(): Promise<void> {
  const drained = metricsRecorder.drain();
  if (drained.minutes.length === 0 && drained.errors.length === 0) {
    return;
  }
  try {
    await ensureMetricIndexes();
    if (drained.minutes.length > 0) {
      await MetricMinuteModel.bulkWrite(
        drained.minutes.map((row) => ({
          updateOne: {
            filter: {
              minute: row.minute,
              route: row.route,
              method: row.method,
              kind: row.kind,
            },
            update: {
              $inc: {
                count: row.count,
                c4xx: row.c4xx,
                c5xx: row.c5xx,
                sumMs: row.sumMs,
                "histogram.b25": row.histogram.b25,
                "histogram.b50": row.histogram.b50,
                "histogram.b100": row.histogram.b100,
                "histogram.b250": row.histogram.b250,
                "histogram.b500": row.histogram.b500,
                "histogram.b1000": row.histogram.b1000,
                "histogram.b2500": row.histogram.b2500,
                "histogram.bInf": row.histogram.bInf,
              },
              $max: { maxMs: row.maxMs },
              $setOnInsert: {
                minute: row.minute,
                route: row.route,
                method: row.method,
                kind: row.kind,
              },
            },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }
    if (drained.errors.length > 0) {
      await ErrorEventModel.insertMany(
        drained.errors.map((event) => errorDocument(event)),
        { ordered: false },
      );
      await pruneErrorEvents();
    }
  } catch (error) {
    metricsRecorder.restore(drained);
    throw error;
  }
}

let flushTimer: ReturnType<typeof setInterval> | undefined;

function startMetricsFlush(): void {
  if (flushTimer) {
    return;
  }
  flushTimer = setInterval(() => {
    void flushMetrics().catch(() => {
      console.error("[api-main] metrics flush failed");
    });
  }, FLUSH_MS);
  flushTimer.unref?.();
}

export const metricsPlugin = new Elysia({ name: "jayla-metrics" })
  .onRequest(({ request }) => {
    startedAt.set(request, performance.now());
  })
  .onAfterResponse({ as: "global" }, ({ request, set, path, route, store, responseValue }) => {
    const pathname = path || new URL(request.url).pathname;
    const start = startedAt.get(request);
    startedAt.delete(request);
    const durationMs = start === undefined ? 0 : Math.max(0, performance.now() - start);
    observeSample({
      store,
      route,
      path: pathname,
      method: request.method,
      status: readStatus(set.status, responseValue),
      durationMs,
      serviceTokenHeader: request.headers.get("x-service-token"),
      authorizationHeader: request.headers.get("authorization"),
      expectedServiceToken: env.SERVICE_TOKEN,
    });
  })
  .onError({ as: "global" }, ({ request, code, error, set, path, route, store }) => {
    recordThrown({
      request,
      path: path || new URL(request.url).pathname,
      route,
      store,
      code: String(code),
      error,
      setStatus: set.status,
    });
  });

startMetricsFlush();

process.once("beforeExit", () => {
  void flushMetrics().catch(() => {
    console.error("[api-main] metrics flush failed");
  });
});
