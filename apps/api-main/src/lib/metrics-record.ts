import { createHash, timingSafeEqual } from "node:crypto";
import type { MetricClientKind, RouteMetricDTO } from "@core/shared-types";
import { METRIC_CLIENT_KINDS } from "@core/shared-types";
import { histogramLatency } from "./quantiles";

export const HISTOGRAM_KEYS = ["b25", "b50", "b100", "b250", "b500", "b1000", "b2500", "bInf"] as const;
export type HistogramKey = (typeof HISTOGRAM_KEYS)[number];
export type HistogramCounts = Record<HistogramKey, number>;

const MAX_ERROR_EVENTS = 500;
const MAX_BUFFER_KEYS = 2_000;
const ROUTE_MAX = 160;

const OBJECT_ID = /\/[a-fA-F0-9]{24}(?=\/|$)/g;
const UUID = /\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?=\/|$)/gi;
const LONG_NUMBER = /\/\d{2,}(?=\/|$)/g;

export type ClientKind = MetricClientKind;

export type MinuteRow = {
  minute: Date;
  route: string;
  method: string;
  kind: ClientKind;
  count: number;
  c4xx: number;
  c5xx: number;
  sumMs: number;
  maxMs: number;
  histogram: HistogramCounts;
};

export type PendingError = {
  at: Date;
  message: string;
  name?: string;
  code?: string;
  path?: string;
  method?: string;
  status?: number;
  requestId?: string;
  fingerprint?: string;
};

export type MetricsSummary = {
  requests: number;
  errors: number;
  errorRate: number;
  latencyMs: { p50: number; p95: number; p99: number };
  routes: RouteMetricDTO[];
};

export function emptyHistogram(): HistogramCounts {
  return { b25: 0, b50: 0, b100: 0, b250: 0, b500: 0, b1000: 0, b2500: 0, bInf: 0 };
}

export function histogramKeyFor(durationMs: number): HistogramKey {
  const ms = Number.isFinite(durationMs) ? durationMs : 0;
  if (ms <= 25) return "b25";
  if (ms <= 50) return "b50";
  if (ms <= 100) return "b100";
  if (ms <= 250) return "b250";
  if (ms <= 500) return "b500";
  if (ms <= 1000) return "b1000";
  if (ms <= 2500) return "b2500";
  return "bInf";
}

export function latencyBounds(maxMs: number): number[] {
  const tail = Math.max(2500, Number.isFinite(maxMs) ? Math.round(maxMs) : 2500);
  return [25, 50, 100, 250, 500, 1000, 2500, tail];
}

export function isClientKind(value: string): value is ClientKind {
  return (METRIC_CLIENT_KINDS as readonly string[]).includes(value);
}

export function serviceTokensMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) {
    return false;
  }
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function classifyClient(input: {
  serviceTokenHeader: string | null;
  authorizationHeader: string | null;
  expectedServiceToken: string;
}): ClientKind {
  const provided = input.serviceTokenHeader ?? "";
  if (serviceTokensMatch(provided, input.expectedServiceToken)) {
    return "telegram-bot";
  }
  const authorization = input.authorizationHeader ?? "";
  if (authorization.startsWith("Bearer ")) {
    const token = authorization.slice("Bearer ".length).trim();
    if (token.length >= 20) {
      return "console";
    }
  }
  return "website";
}

export function sanitizeRoutePath(pathname: string): string {
  const noQuery = pathname.split("?")[0] ?? "/";
  const noHash = noQuery.split("#")[0] ?? "/";
  const collapsed = noHash.replace(/\/{2,}/g, "/");
  const trimmed = collapsed.length > 1 && collapsed.endsWith("/") ? collapsed.slice(0, -1) : collapsed;
  const templated = trimmed.replace(UUID, "/:id").replace(OBJECT_ID, "/:id").replace(LONG_NUMBER, "/:id");
  const safe = templated.replace(/[^\w\-./:~*]/g, "").slice(0, ROUTE_MAX);
  if (!safe) {
    return "/";
  }
  return safe.startsWith("/") ? safe : `/${safe}`;
}

function templateMatchesPath(template: string, path: string): boolean {
  const staticPrefix = template.split("/:")[0]?.split("/*")[0] ?? template;
  return staticPrefix.length > 1 && path.startsWith(staticPrefix);
}

function readStorePattern(store: unknown, path: string): string | undefined {
  if (!store || typeof store !== "object") {
    return undefined;
  }
  const record = store as Record<string, unknown>;
  for (const key of ["route", "path"] as const) {
    const value = record[key];
    if (typeof value !== "string" || !value.startsWith("/")) {
      continue;
    }
    if (!(value.includes(":") || value.includes("*"))) {
      continue;
    }
    if (!templateMatchesPath(value, path)) {
      continue;
    }
    return sanitizeRoutePath(value);
  }
  return undefined;
}

export function resolveRouteTemplate(input: { store: unknown; route?: string; path: string }): string {
  const path = input.path.split("?")[0] ?? "/";
  const fromStore = readStorePattern(input.store, path);
  if (fromStore) {
    return fromStore;
  }
  const route = input.route?.trim();
  if (route && route.startsWith("/") && (route.includes(":") || route.includes("*")) && templateMatchesPath(route, path)) {
    return sanitizeRoutePath(route);
  }
  return sanitizeRoutePath(path);
}

export function shouldSkipMetrics(pathname: string): boolean {
  const raw = pathname.split("?")[0] ?? pathname;
  const path = raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw;
  if (path === "/health" || path === "/api/health" || path === "/api/v1/health") {
    return true;
  }
  return path.includes("/admin/metrics") || path.includes("/admin/health");
}

export function normalizeMethod(method: string): string {
  const upper = method.toUpperCase().replace(/[^A-Z]/g, "");
  return (upper || "GET").slice(0, 8);
}

export function floorToMinute(date: Date): Date {
  const ms = date.getTime();
  return new Date(ms - (ms % 60_000));
}

function rowKey(row: Pick<MinuteRow, "minute" | "route" | "method" | "kind">): string {
  return `${row.minute.toISOString()}|${row.method}|${row.kind}|${row.route}`;
}

function cloneRow(row: MinuteRow): MinuteRow {
  return {
    ...row,
    minute: new Date(row.minute.getTime()),
    histogram: { ...row.histogram },
  };
}

function errorRate(errors: number, requests: number): number {
  if (requests <= 0) {
    return 0;
  }
  return Math.round((errors / requests) * 10_000) / 10_000;
}

function countsOf(histogram: HistogramCounts): number[] {
  return HISTOGRAM_KEYS.map((key) => histogram[key]);
}

export function summarizeMinutes(rows: readonly MinuteRow[]): MetricsSummary {
  let requests = 0;
  let errors = 0;
  let maxMs = 0;
  const histogram = emptyHistogram();
  const grouped = new Map<string, MinuteRow>();

  for (const row of rows) {
    requests += row.count;
    errors += row.c5xx;
    maxMs = Math.max(maxMs, row.maxMs);
    for (const key of HISTOGRAM_KEYS) {
      histogram[key] += row.histogram[key];
    }
    const groupKey = `${row.method}|${row.kind}|${row.route}`;
    const existing = grouped.get(groupKey);
    if (!existing) {
      grouped.set(groupKey, cloneRow({ ...row, minute: new Date(0) }));
      continue;
    }
    existing.count += row.count;
    existing.c4xx += row.c4xx;
    existing.c5xx += row.c5xx;
    existing.sumMs += row.sumMs;
    existing.maxMs = Math.max(existing.maxMs, row.maxMs);
    for (const key of HISTOGRAM_KEYS) {
      existing.histogram[key] += row.histogram[key];
    }
  }

  const routes: RouteMetricDTO[] = [...grouped.values()]
    .map((row) => ({
      route: row.route,
      method: row.method,
      kind: row.kind,
      requests: row.count,
      c4xx: row.c4xx,
      c5xx: row.c5xx,
      avgMs: row.count > 0 ? Math.round(row.sumMs / row.count) : 0,
      maxMs: row.maxMs,
      latencyMs: histogramLatency(countsOf(row.histogram), latencyBounds(row.maxMs)),
    }))
    .sort((left, right) => {
      if (right.requests !== left.requests) {
        return right.requests - left.requests;
      }
      if (left.route !== right.route) {
        return left.route < right.route ? -1 : 1;
      }
      if (left.method !== right.method) {
        return left.method < right.method ? -1 : 1;
      }
      if (left.kind === right.kind) {
        return 0;
      }
      return left.kind < right.kind ? -1 : 1;
    })
    .slice(0, 100);

  return {
    requests,
    errors,
    errorRate: errorRate(errors, requests),
    latencyMs: histogramLatency(countsOf(histogram), latencyBounds(maxMs)),
    routes,
  };
}

export function readHistogram(value: unknown): HistogramCounts {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const counts = emptyHistogram();
  for (const key of HISTOGRAM_KEYS) {
    const raw = source[key];
    counts[key] = typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }
  return counts;
}

export class MetricsRecorder {
  private readonly minutes = new Map<string, MinuteRow>();
  private errors: PendingError[] = [];

  record(input: {
    at: Date;
    route: string;
    method: string;
    status: number;
    durationMs: number;
    kind: ClientKind;
  }): void {
    const duration = Math.min(120_000, Math.max(0, Math.round(input.durationMs)));
    const row: MinuteRow = {
      minute: floorToMinute(input.at),
      route: input.route.slice(0, ROUTE_MAX) || "/",
      method: normalizeMethod(input.method),
      kind: input.kind,
      count: 1,
      c4xx: input.status >= 400 && input.status < 500 ? 1 : 0,
      c5xx: input.status >= 500 && input.status < 600 ? 1 : 0,
      sumMs: duration,
      maxMs: duration,
      histogram: emptyHistogram(),
    };
    row.histogram[histogramKeyFor(duration)] = 1;
    this.absorb(row);
  }

  pushError(event: PendingError): void {
    this.errors.push(event);
    if (this.errors.length > MAX_ERROR_EVENTS) {
      this.errors.splice(0, this.errors.length - MAX_ERROR_EVENTS);
    }
  }

  snapshot(): MinuteRow[] {
    return [...this.minutes.values()].map(cloneRow);
  }

  drain(): { minutes: MinuteRow[]; errors: PendingError[] } {
    const minutes = this.snapshot();
    const errors = this.errors;
    this.minutes.clear();
    this.errors = [];
    return { minutes, errors };
  }

  restore(snapshot: { minutes: MinuteRow[]; errors: PendingError[] }): void {
    for (const row of snapshot.minutes) {
      this.absorb(cloneRow(row));
    }
    if (snapshot.errors.length > 0) {
      this.errors = [...snapshot.errors, ...this.errors].slice(-MAX_ERROR_EVENTS);
    }
  }

  private absorb(row: MinuteRow): void {
    const key = rowKey(row);
    const existing = this.minutes.get(key);
    if (!existing && this.minutes.size >= MAX_BUFFER_KEYS) {
      row.route = "*";
      const overflowKey = rowKey(row);
      const overflow = this.minutes.get(overflowKey);
      if (overflow) {
        this.mergeInto(overflow, row);
        return;
      }
      this.minutes.set(overflowKey, row);
      return;
    }
    if (!existing) {
      this.minutes.set(key, row);
      return;
    }
    this.mergeInto(existing, row);
  }

  private mergeInto(target: MinuteRow, row: MinuteRow): void {
    target.count += row.count;
    target.c4xx += row.c4xx;
    target.c5xx += row.c5xx;
    target.sumMs += row.sumMs;
    target.maxMs = Math.max(target.maxMs, row.maxMs);
    for (const key of HISTOGRAM_KEYS) {
      target.histogram[key] += row.histogram[key];
    }
  }
}

export const metricsRecorder = new MetricsRecorder();

export type ObserveInput = {
  store: unknown;
  route?: string;
  path: string;
  method: string;
  status: number;
  durationMs: number;
  serviceTokenHeader: string | null;
  authorizationHeader: string | null;
  expectedServiceToken: string;
  at?: Date;
};

export function observeSample(input: ObserveInput, recorder: MetricsRecorder = metricsRecorder): void {
  if (shouldSkipMetrics(input.path)) {
    return;
  }
  recorder.record({
    at: input.at ?? new Date(),
    route: resolveRouteTemplate({ store: input.store, route: input.route, path: input.path }),
    method: input.method,
    status: input.status,
    durationMs: input.durationMs,
    kind: classifyClient({
      serviceTokenHeader: input.serviceTokenHeader,
      authorizationHeader: input.authorizationHeader,
      expectedServiceToken: input.expectedServiceToken,
    }),
  });
}

export function minuteInRange(minute: Date, from: Date, to: Date): boolean {
  const start = floorToMinute(from).getTime();
  return minute.getTime() >= start && minute.getTime() <= to.getTime();
}
