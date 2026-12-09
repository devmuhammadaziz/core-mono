import { describe, expect, test } from "bun:test";
import { ApiError } from "./api-error";
import { decodeDateCursor, encodeDateCursor } from "./cursor";
import {
  classifyClient,
  MetricsRecorder,
  observeSample,
  resolveRouteTemplate,
  serviceTokensMatch,
  shouldSkipMetrics,
  summarizeMinutes,
} from "./metrics-record";
import { resolveMetricsRange } from "../modules/admin-metrics/admin-metrics.service";
import { histogramKeyFor, latencyBounds } from "./metrics-record";
import { latencyQuantiles } from "./quantiles";
import { Types } from "mongoose";

const SERVICE_TOKEN = "service-token-service-token-service-32";

function representative(durationMs: number, maxMs: number): number {
  const bounds = latencyBounds(maxMs);
  const key = histogramKeyFor(durationMs);
  const index = ["b25", "b50", "b100", "b250", "b500", "b1000", "b2500", "bInf"].indexOf(key);
  return bounds[index] ?? bounds.at(-1) ?? 0;
}

describe("metrics recorder", () => {
  test("classifies the bot with a constant-time token compare, then console, then website", () => {
    expect(serviceTokensMatch(SERVICE_TOKEN, SERVICE_TOKEN)).toBe(true);
    expect(serviceTokensMatch(`${SERVICE_TOKEN}x`, `${SERVICE_TOKEN}y`)).toBe(false);
    expect(serviceTokensMatch("", SERVICE_TOKEN)).toBe(false);

    expect(
      classifyClient({
        serviceTokenHeader: SERVICE_TOKEN,
        authorizationHeader: `Bearer ${"a".repeat(40)}`,
        expectedServiceToken: SERVICE_TOKEN,
      }),
    ).toBe("telegram-bot");
    expect(
      classifyClient({
        serviceTokenHeader: "not-the-service-token-value-here",
        authorizationHeader: `Bearer ${"a".repeat(20)}`,
        expectedServiceToken: SERVICE_TOKEN,
      }),
    ).toBe("console");
    expect(
      classifyClient({
        serviceTokenHeader: null,
        authorizationHeader: "Bearer short-token",
        expectedServiceToken: SERVICE_TOKEN,
      }),
    ).toBe("website");
  });

  test("prefers a matching route template and otherwise strips ids", () => {
    expect(
      resolveRouteTemplate({
        store: { route: "/api/v1/listings/:id" },
        route: "/api/v1/other/:id",
        path: "/api/v1/listings/64b7f3c2a1d4e5f678901234?token=secret",
      }),
    ).toBe("/api/v1/listings/:id");
    expect(
      resolveRouteTemplate({
        store: { path: "/users/:id" },
        route: "/api/v1/listings/:id",
        path: "/api/v1/listings/64b7f3c2a1d4e5f678901234",
      }),
    ).toBe("/api/v1/listings/:id");
    expect(
      resolveRouteTemplate({
        store: {},
        path: "/api/v1/orders/42/items/550e8400-e29b-41d4-a716-446655440000",
      }),
    ).toBe("/api/v1/orders/:id/items/:id");
  });

  test("skips health and metrics routes", () => {
    expect(shouldSkipMetrics("/health")).toBe(true);
    expect(shouldSkipMetrics("/health/")).toBe(true);
    expect(shouldSkipMetrics("/api/v1/admin/metrics/overview")).toBe(true);
    expect(shouldSkipMetrics("/api/v1/admin/health")).toBe(true);
    expect(shouldSkipMetrics("/api/v1/listings")).toBe(false);
  });

  test("rolls minute histograms into nearest-rank p50 p95 and p99", () => {
    const recorder = new MetricsRecorder();
    const at = new Date("2026-12-09T12:00:10.000Z");
    const durations = [10, 30, 80, 200, 3000];
    for (const durationMs of durations) {
      recorder.record({
        at,
        route: "/api/v1/listings/:id",
        method: "GET",
        status: durationMs === 3000 ? 500 : durationMs === 30 ? 404 : 200,
        durationMs,
        kind: "website",
      });
    }
    recorder.record({
      at,
      route: "/api/v1/bot/listings",
      method: "POST",
      status: 201,
      durationMs: 40,
      kind: "telegram-bot",
    });

    const summary = summarizeMinutes(recorder.snapshot());
    const samples = durations.map((durationMs) => representative(durationMs, 3000));
    expect(summary.requests).toBe(6);
    expect(summary.errors).toBe(1);
    expect(summary.errorRate).toBeCloseTo(1 / 6, 4);
    expect(summary.latencyMs.p50).toBe(latencyQuantiles([...samples, representative(40, 3000)]).p50);
    expect(summary.latencyMs).toEqual(latencyQuantiles([...samples, representative(40, 3000)]));

    const listings = summary.routes.find((row) => row.route === "/api/v1/listings/:id");
    expect(listings).toMatchObject({
      method: "GET",
      kind: "website",
      requests: 5,
      c4xx: 1,
      c5xx: 1,
      latencyMs: latencyQuantiles(samples),
    });
    expect(summary.routes.some((row) => row.kind === "telegram-bot" && row.c5xx === 0)).toBe(true);
  });

  test("keeps the last 500 errors and restores a failed flush", () => {
    const recorder = new MetricsRecorder();
    for (let index = 0; index < 520; index += 1) {
      recorder.pushError({ at: new Date(index), message: String(index) });
    }
    recorder.record({
      at: new Date("2026-12-09T12:00:10.000Z"),
      route: "/api/v1/listings",
      method: "GET",
      status: 200,
      durationMs: 12,
      kind: "website",
    });
    const drained = recorder.drain();
    expect(drained.errors).toHaveLength(500);
    expect(drained.errors[0]?.message).toBe("20");
    expect(drained.errors[499]?.message).toBe("519");

    recorder.record({
      at: new Date("2026-12-09T12:00:20.000Z"),
      route: "/api/v1/listings",
      method: "GET",
      status: 200,
      durationMs: 18,
      kind: "website",
    });
    recorder.pushError({ at: new Date(), message: "newer" });
    recorder.restore(drained);
    const again = recorder.drain();
    expect(again.minutes[0]?.count).toBe(2);
    expect(again.minutes[0]?.maxMs).toBe(18);
    expect(again.errors.at(-1)?.message).toBe("newer");
    expect(again.errors).toHaveLength(500);
  });

  test("does not record skipped paths and reads the template from the request", () => {
    const recorder = new MetricsRecorder();
    observeSample(
      {
        store: {},
        route: "/health",
        path: "/health",
        method: "get",
        status: 200,
        durationMs: 5,
        serviceTokenHeader: null,
        authorizationHeader: null,
        expectedServiceToken: SERVICE_TOKEN,
      },
      recorder,
    );
    observeSample(
      {
        store: { route: "/api/v1/admin/auth/sessions/:id/revoke" },
        path: "/api/v1/admin/auth/sessions/64b7f3c2a1d4e5f678901234/revoke",
        method: "post",
        status: 401,
        durationMs: 15,
        serviceTokenHeader: null,
        authorizationHeader: `Bearer ${"b".repeat(24)}`,
        expectedServiceToken: SERVICE_TOKEN,
      },
      recorder,
    );
    const [row] = recorder.snapshot();
    expect(recorder.snapshot()).toHaveLength(1);
    expect(row?.route).toBe("/api/v1/admin/auth/sessions/:id/revoke");
    expect(row?.method).toBe("POST");
    expect(row?.kind).toBe("console");
    expect(row?.c4xx).toBe(1);
  });
});

describe("metrics range", () => {
  test("accepts the dashboard windows and rejects anything else", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");
    const hour = resolveMetricsRange("1h", now);
    expect(hour.from.toISOString()).toBe("2026-12-09T11:00:00.000Z");
    expect(hour.to.toISOString()).toBe(now.toISOString());
    expect(resolveMetricsRange(undefined, now).from.toISOString()).toBe(hour.from.toISOString());
    expect(() => resolveMetricsRange("2h", now)).toThrow(ApiError);
  });
});

describe("date cursor", () => {
  test("round-trips an instant and an object id", () => {
    const at = new Date("2026-12-09T12:00:00.000Z");
    const id = new Types.ObjectId("64b7f3c2a1d4e5f678901234");
    expect(decodeDateCursor(encodeDateCursor(at, id))).toEqual({ at, id });
    expect(() => decodeDateCursor("not-a-cursor")).toThrow(ApiError);
    expect(decodeDateCursor(undefined)).toBeUndefined();
  });
});
