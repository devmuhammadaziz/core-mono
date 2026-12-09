import { getDatabaseStatus } from "../../config/db";
import { ApiError } from "../../lib/api-error";
import { HealthSampleModel } from "../../models/HealthSample";
import { safeDetails } from "./health.details";
import { classifyTelegramBot, clipLine, toStoredStatus } from "./health.rules";
import type { HeartbeatSnapshot } from "./health.types";

export type HeartbeatInput = {
  version: string;
  startedAt: string;
  pollingOk: boolean;
  lastUpdateAt: string | null;
  updatesLastMinute: number;
  errorsLastMinute: number;
  apiLatencyAvgMs: number;
  jobQueueDepth: number;
  lastTelegramOkAt: string | null;
  lastTelegramError?: string | null;
  channelAdmin: boolean;
  groupOk: boolean;
  fsmStorage: string;
};

const MAX_COUNT = 1_000_000;

let current: HeartbeatSnapshot | null = null;

export function getStoredHeartbeat(): HeartbeatSnapshot | null {
  return current;
}

export async function acceptHeartbeat(input: HeartbeatInput): Promise<HeartbeatSnapshot> {
  const now = new Date();
  const error = normalizeError(input.lastTelegramError);
  let lastTelegramErrorAt: string | null = null;
  if (error) {
    if (current && current.lastTelegramError === error && current.lastTelegramErrorAt) {
      lastTelegramErrorAt = current.lastTelegramErrorAt;
    } else {
      lastTelegramErrorAt = now.toISOString();
    }
  }

  const stored: HeartbeatSnapshot = {
    version: input.version.trim().slice(0, 32),
    startedAt: requireIso(input.startedAt),
    pollingOk: input.pollingOk,
    lastUpdateAt: input.lastUpdateAt ? requireIso(input.lastUpdateAt) : null,
    updatesLastMinute: requireCount(input.updatesLastMinute),
    errorsLastMinute: requireCount(input.errorsLastMinute),
    apiLatencyAvgMs: requireLatency(input.apiLatencyAvgMs),
    jobQueueDepth: requireCount(input.jobQueueDepth),
    lastTelegramOkAt: input.lastTelegramOkAt ? requireIso(input.lastTelegramOkAt) : null,
    lastTelegramError: error,
    lastTelegramErrorAt,
    channelAdmin: input.channelAdmin,
    groupOk: input.groupOk,
    fsmStorage: input.fsmStorage.trim().slice(0, 32),
    receivedAt: now.toISOString(),
  };

  current = stored;
  await persistHeartbeatSample(stored);
  return stored;
}

export async function hydrateHeartbeat(): Promise<void> {
  if (current) return;
  try {
    const doc = await HealthSampleModel.findOne({ service: "telegram_bot" }).sort({ at: -1 }).lean();
    const parsed = parseHeartbeatDetails(doc?.details);
    if (parsed) current = parsed;
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error";
    console.error(`[health] heartbeat hydrate failed: ${name}`);
  }
}

export function parseHeartbeatDetails(details: unknown): HeartbeatSnapshot | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const root = details as Record<string, unknown>;
  const source = root.heartbeat;
  if (!source || typeof source !== "object" || Array.isArray(source)) return null;
  return parseHeartbeatRecord(source as Record<string, unknown>);
}

async function persistHeartbeatSample(stored: HeartbeatSnapshot): Promise<void> {
  const ageMs = 0;
  const level = classifyTelegramBot({
    heartbeatAgeMs: ageMs,
    pollingOk: stored.pollingOk,
    errorsLastMinute: stored.errorsLastMinute,
  });
  const line = clipLine(
    `v${stored.version} · ${stored.pollingOk ? "polling" : "polling stopped"} · ${stored.updatesLastMinute}/min · errors ${stored.errorsLastMinute}`,
  );
  try {
    await HealthSampleModel.create({
      at: new Date(stored.receivedAt),
      service: "telegram_bot",
      status: toStoredStatus(level),
      database: getDatabaseStatus(),
      latencyMs: Math.max(0, Math.round(stored.apiLatencyAvgMs)),
      botOk: level !== "down",
      details: safeDetails({
        line,
        heartbeat: { ...stored },
      }),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "Error";
    console.error(`[health] heartbeat sample was not stored: ${name}`);
  }
}

function parseHeartbeatRecord(row: Record<string, unknown>): HeartbeatSnapshot | null {
  if (typeof row.version !== "string" || typeof row.receivedAt !== "string") return null;
  if (typeof row.pollingOk !== "boolean" || typeof row.channelAdmin !== "boolean" || typeof row.groupOk !== "boolean") {
    return null;
  }
  if (typeof row.fsmStorage !== "string" || typeof row.startedAt !== "string") return null;
  const updates = finiteNumber(row.updatesLastMinute);
  const errors = finiteNumber(row.errorsLastMinute);
  const latency = finiteNumber(row.apiLatencyAvgMs);
  const depth = finiteNumber(row.jobQueueDepth);
  if (updates === null || errors === null || latency === null || depth === null) return null;
  return {
    version: row.version,
    startedAt: row.startedAt,
    pollingOk: row.pollingOk,
    lastUpdateAt: typeof row.lastUpdateAt === "string" ? row.lastUpdateAt : null,
    updatesLastMinute: updates,
    errorsLastMinute: errors,
    apiLatencyAvgMs: latency,
    jobQueueDepth: depth,
    lastTelegramOkAt: typeof row.lastTelegramOkAt === "string" ? row.lastTelegramOkAt : null,
    lastTelegramError: typeof row.lastTelegramError === "string" ? row.lastTelegramError : null,
    lastTelegramErrorAt: typeof row.lastTelegramErrorAt === "string" ? row.lastTelegramErrorAt : null,
    channelAdmin: row.channelAdmin,
    groupOk: row.groupOk,
    fsmStorage: row.fsmStorage,
    receivedAt: row.receivedAt,
  };
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function requireCount(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > MAX_COUNT) {
    throw new ApiError(422, "VALIDATION_ERROR", "Request validation failed");
  }
  return value;
}

function requireLatency(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 600_000) {
    throw new ApiError(422, "VALIDATION_ERROR", "Request validation failed");
  }
  return Math.round(value * 10) / 10;
}

function requireIso(value: string): string {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new ApiError(422, "VALIDATION_ERROR", "Request validation failed");
  }
  return new Date(ms).toISOString();
}

function normalizeError(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.replace(/[\r\n\u0000]/g, " ").trim().slice(0, 300);
  return trimmed.length > 0 ? trimmed : null;
}
