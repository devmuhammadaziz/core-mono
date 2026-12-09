import {
  BOT_ERROR_DEGRADED_OVER,
  BOT_STALE_MS,
  HOST_DISK_FREE,
  HOST_LOAD_PER_CPU,
  HOST_MEMORY_USED,
  TELEGRAM_API_SLOW_MS,
  TELEGRAM_ERROR_WINDOW_MS,
} from "./health.constants";
import type { HealthLevel, StoredHealthStatus } from "./health.types";

export type OpenIncidentSeverity = "medium" | "critical" | null;

export type IncidentAction = "none" | "open" | "resolve" | "update";

export function toStoredStatus(level: HealthLevel): StoredHealthStatus {
  return level === "operational" ? "ok" : level;
}

export function fromStoredStatus(status: StoredHealthStatus): HealthLevel {
  return status === "ok" ? "operational" : status;
}

export function toOverviewStatus(level: HealthLevel): StoredHealthStatus {
  return toStoredStatus(level);
}

export function worstLevel(levels: readonly HealthLevel[]): HealthLevel {
  if (levels.includes("down")) return "down";
  if (levels.includes("degraded")) return "degraded";
  return "operational";
}

export function classifyLatency(input: { failed: boolean; latencyMs: number; highMs: number }): HealthLevel {
  if (input.failed) return "down";
  if (input.latencyMs > input.highMs) return "degraded";
  return "operational";
}

export function classifyHttpProbe(input: {
  failed: boolean;
  explicitDegraded: boolean;
  latencyMs: number;
  highMs: number;
}): HealthLevel {
  if (input.failed) return "down";
  if (input.explicitDegraded || input.latencyMs > input.highMs) return "degraded";
  return "operational";
}

export function classifyTelegramBot(input: {
  heartbeatAgeMs: number | null;
  pollingOk: boolean;
  errorsLastMinute: number;
}): HealthLevel {
  if (input.heartbeatAgeMs === null || input.heartbeatAgeMs > BOT_STALE_MS) return "down";
  if (!input.pollingOk) return "down";
  if (input.errorsLastMinute > BOT_ERROR_DEGRADED_OVER) return "degraded";
  return "operational";
}

export function classifyTelegramApi(input: {
  heartbeatAgeMs: number | null;
  errorAgeMs: number | null;
  apiLatencyAvgMs: number;
}): HealthLevel {
  if (input.heartbeatAgeMs === null || input.heartbeatAgeMs > BOT_STALE_MS) return "down";
  if (input.errorAgeMs !== null && input.errorAgeMs <= TELEGRAM_ERROR_WINDOW_MS) return "degraded";
  if (input.apiLatencyAvgMs > TELEGRAM_API_SLOW_MS) return "degraded";
  return "operational";
}

export function classifyAccess(input: { heartbeatAgeMs: number | null; ok: boolean }): HealthLevel {
  if (input.heartbeatAgeMs === null || input.heartbeatAgeMs > BOT_STALE_MS) return "down";
  if (!input.ok) return "degraded";
  return "operational";
}

export function classifyHost(input: {
  failed: boolean;
  load1: number;
  cpuCount: number;
  memoryUsedRatio: number;
  diskFreeRatio: number | null;
}): HealthLevel {
  if (input.failed || !Number.isFinite(input.memoryUsedRatio)) return "down";
  const loadHigh = input.cpuCount > 0 && input.load1 / input.cpuCount > HOST_LOAD_PER_CPU;
  const memoryHigh = input.memoryUsedRatio > HOST_MEMORY_USED;
  const diskLow = input.diskFreeRatio !== null && input.diskFreeRatio < HOST_DISK_FREE;
  if (loadHigh || memoryHigh || diskLow) return "degraded";
  return "operational";
}

export function incidentSeverity(level: HealthLevel): "medium" | "critical" {
  return level === "down" ? "critical" : "medium";
}

export function alertSeverity(level: HealthLevel): "warning" | "critical" {
  return level === "down" ? "critical" : "warning";
}

export function incidentAction(level: HealthLevel, openSeverity: OpenIncidentSeverity): IncidentAction {
  if (level === "operational") return openSeverity ? "resolve" : "none";
  const next = incidentSeverity(level);
  if (!openSeverity) return "open";
  return openSeverity === next ? "none" : "update";
}

export function clipLine(value: string, max = 180): string {
  return value.replace(/[\r\n\u0000]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

export function levelFromRank(rank: number): HealthLevel {
  if (rank >= 2) return "down";
  if (rank >= 1) return "degraded";
  return "operational";
}
