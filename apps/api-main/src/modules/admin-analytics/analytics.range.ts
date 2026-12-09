import type { AnalyticsRange } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";

const RANGE_MS = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  "90d": 90 * 24 * 60 * 60 * 1000,
} as const;

export type AnalyticsUnit = "hour" | "day";

export type ResolvedAnalyticsWindow = {
  range: AnalyticsRange;
  from: Date;
  to: Date;
  previousFrom: Date;
  unit: AnalyticsUnit;
};

function isRange(value: string): value is AnalyticsRange {
  return Object.prototype.hasOwnProperty.call(RANGE_MS, value);
}

export function resolveAnalyticsRange(range: string | undefined, now = new Date()): ResolvedAnalyticsWindow {
  const key = range ?? "7d";
  if (!isRange(key)) {
    throw new ApiError(400, "INVALID_RANGE", "Range must be 1h, 6h, 24h, 7d, 30d, or 90d");
  }
  const to = new Date(now);
  const span = RANGE_MS[key];
  const from = new Date(to.getTime() - span);
  const unit: AnalyticsUnit = key === "7d" || key === "30d" || key === "90d" ? "day" : "hour";
  return {
    range: key,
    from,
    to,
    previousFrom: new Date(from.getTime() - span),
    unit,
  };
}

const ALMATY_OFFSET_MS = 5 * 60 * 60 * 1000;

export function almatyBucketStart(date: Date, unit: AnalyticsUnit): Date {
  const shifted = new Date(date.getTime() + ALMATY_OFFSET_MS);
  if (unit === "day") shifted.setUTCHours(0, 0, 0, 0);
  else shifted.setUTCMinutes(0, 0, 0);
  return new Date(shifted.getTime() - ALMATY_OFFSET_MS);
}

export function bucketStarts(from: Date, to: Date, unit: AnalyticsUnit): Date[] {
  const step = unit === "day" ? 86_400_000 : 3_600_000;
  const buckets: Date[] = [];
  for (let cursor = almatyBucketStart(from, unit).getTime(); cursor <= to.getTime() && buckets.length < 400; cursor += step) {
    buckets.push(new Date(cursor));
  }
  if (buckets.length === 0) buckets.push(almatyBucketStart(from, unit));
  return buckets;
}
