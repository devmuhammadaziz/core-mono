import type { ErrorEventDTO, ErrorEventPage, MetricsOverviewDTO, RouteMetricDTO } from "@core/shared-types";
import mongoose from "mongoose";
import { ApiError } from "../../lib/api-error";
import { decodeDateCursor, encodeDateCursor } from "../../lib/cursor";
import {
  floorToMinute,
  isClientKind,
  metricsRecorder,
  minuteInRange,
  readHistogram,
  summarizeMinutes,
  type MinuteRow,
} from "../../lib/metrics-record";
import { ErrorEventModel } from "../../models/ErrorEvent";
import { MetricMinuteModel } from "../../models/MetricMinute";

const RANGE_MS = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
} as const;

export type MetricsRange = keyof typeof RANGE_MS;

type AggRow = {
  _id: { route: string; method: string; kind: string };
  count: number;
  c4xx: number;
  c5xx: number;
  sumMs: number;
  maxMs: number | null;
  b25: number;
  b50: number;
  b100: number;
  b250: number;
  b500: number;
  b1000: number;
  b2500: number;
  bInf: number;
};

function isRange(value: string): value is MetricsRange {
  return Object.prototype.hasOwnProperty.call(RANGE_MS, value);
}

export function resolveMetricsRange(range: string | undefined, now = new Date()): { from: Date; to: Date } {
  const key = range ?? "1h";
  if (!isRange(key)) {
    throw new ApiError(400, "INVALID_RANGE", "Range must be 1h, 6h, 24h, 7d, or 30d");
  }
  const to = new Date(now);
  return { from: new Date(to.getTime() - RANGE_MS[key]), to };
}

function clampLimit(limit: number): number {
  if (!Number.isFinite(limit)) {
    return 20;
  }
  return Math.min(24, Math.max(1, Math.floor(limit)));
}

function isAggRow(value: unknown): value is AggRow {
  if (!value || typeof value !== "object") {
    return false;
  }
  const row = value as Record<string, unknown>;
  const id = row._id;
  if (!id || typeof id !== "object") {
    return false;
  }
  const ident = id as Record<string, unknown>;
  return (
    typeof ident.route === "string" &&
    typeof ident.method === "string" &&
    typeof ident.kind === "string" &&
    typeof row.count === "number"
  );
}

function numberField(row: AggRow, key: keyof AggRow): number {
  const value = row[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function aggToMinute(row: AggRow, minute: Date): MinuteRow | undefined {
  if (!isClientKind(row._id.kind)) {
    return undefined;
  }
  return {
    minute,
    route: row._id.route,
    method: row._id.method,
    kind: row._id.kind,
    count: row.count,
    c4xx: numberField(row, "c4xx"),
    c5xx: numberField(row, "c5xx"),
    sumMs: numberField(row, "sumMs"),
    maxMs: numberField(row, "maxMs"),
    histogram: readHistogram({
      b25: numberField(row, "b25"),
      b50: numberField(row, "b50"),
      b100: numberField(row, "b100"),
      b250: numberField(row, "b250"),
      b500: numberField(row, "b500"),
      b1000: numberField(row, "b1000"),
      b2500: numberField(row, "b2500"),
      bInf: numberField(row, "bInf"),
    }),
  };
}

async function rowsForRange(from: Date, to: Date): Promise<MinuteRow[]> {
  const raw: unknown = await MetricMinuteModel.aggregate([
    { $match: { minute: { $gte: floorToMinute(from), $lte: to } } },
    {
      $group: {
        _id: { route: "$route", method: "$method", kind: "$kind" },
        count: { $sum: "$count" },
        c4xx: { $sum: "$c4xx" },
        c5xx: { $sum: "$c5xx" },
        sumMs: { $sum: "$sumMs" },
        maxMs: { $max: "$maxMs" },
        b25: { $sum: "$histogram.b25" },
        b50: { $sum: "$histogram.b50" },
        b100: { $sum: "$histogram.b100" },
        b250: { $sum: "$histogram.b250" },
        b500: { $sum: "$histogram.b500" },
        b1000: { $sum: "$histogram.b1000" },
        b2500: { $sum: "$histogram.b2500" },
        bInf: { $sum: "$histogram.bInf" },
      },
    },
  ]);

  const stored = (Array.isArray(raw) ? raw.filter(isAggRow) : [])
    .map((row) => aggToMinute(row, from))
    .filter((row): row is MinuteRow => row !== undefined);
  const pending = metricsRecorder.snapshot().filter((row) => minuteInRange(row.minute, from, to));
  return [...stored, ...pending];
}

export async function getMetricsOverview(range: string | undefined, now = new Date()): Promise<MetricsOverviewDTO> {
  const { from, to } = resolveMetricsRange(range, now);
  const summary = summarizeMinutes(await rowsForRange(from, to));
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    requests: summary.requests,
    errors: summary.errors,
    errorRate: summary.errorRate,
    latencyMs: summary.latencyMs,
  };
}

export async function getRouteMetrics(range: string | undefined, now = new Date()): Promise<{ data: RouteMetricDTO[] }> {
  const { from, to } = resolveMetricsRange(range, now);
  const summary = summarizeMinutes(await rowsForRange(from, to));
  return { data: summary.routes };
}

type ErrorLean = {
  _id: mongoose.Types.ObjectId;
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

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function isErrorLean(value: unknown): value is ErrorLean {
  if (!value || typeof value !== "object") {
    return false;
  }
  const doc = value as Record<string, unknown>;
  return doc._id instanceof mongoose.Types.ObjectId && doc.at instanceof Date && typeof doc.message === "string";
}

function toErrorDto(doc: ErrorLean): ErrorEventDTO {
  const dto: ErrorEventDTO = {
    id: doc._id.toHexString(),
    at: doc.at.toISOString(),
    message: doc.message,
  };
  const name = optionalString(doc.name);
  const code = optionalString(doc.code);
  const path = optionalString(doc.path);
  const method = optionalString(doc.method);
  const requestId = optionalString(doc.requestId);
  const fingerprint = optionalString(doc.fingerprint);
  if (name) dto.name = name;
  if (code) dto.code = code;
  if (path) dto.path = path;
  if (method) dto.method = method;
  if (typeof doc.status === "number" && Number.isFinite(doc.status)) dto.status = doc.status;
  if (requestId) dto.requestId = requestId;
  if (fingerprint) dto.fingerprint = fingerprint;
  return dto;
}

export async function listErrorEvents(input: { cursor?: string; limit: number }): Promise<ErrorEventPage> {
  const limit = clampLimit(input.limit);
  const cursor = decodeDateCursor(input.cursor);
  const filter: mongoose.FilterQuery<ErrorLean> = {};
  if (cursor) {
    filter.$or = [{ at: { $lt: cursor.at } }, { at: cursor.at, _id: { $lt: cursor.id } }];
  }

  const raw: unknown = await ErrorEventModel.find(filter).sort({ at: -1, _id: -1 }).limit(limit + 1).lean();
  const docs = (Array.isArray(raw) ? raw.filter(isErrorLean) : []).slice(0, limit + 1);
  const page = docs.slice(0, limit);
  const last = page.at(-1);
  const nextCursor = docs.length > limit && last ? encodeDateCursor(last.at, last._id) : undefined;
  return nextCursor ? { data: page.map(toErrorDto), nextCursor } : { data: page.map(toErrorDto) };
}
