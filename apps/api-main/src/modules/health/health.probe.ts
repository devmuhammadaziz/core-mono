import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import mongoose from "mongoose";
import { env } from "../../config/env";
import {
  DB_SIZE_INTERVAL_MS,
  EVENT_LOOP_SLOW_MS,
  HTTP_SLOW_MS,
  HTTP_TIMEOUT_MS,
  MONGO_SLOW_MS,
} from "./health.constants";
import { getStoredHeartbeat } from "./heartbeat.service";
import { classifyHost, classifyHttpProbe, classifyLatency, clipLine } from "./health.rules";
import type { HeartbeatSnapshot, HostStats, ServiceSample } from "./health.types";
import { botServiceSamples } from "./health.bot-samples";

const API_VERSION = readPackageVersion();

let dbSizeCache: { bytes: number; at: number } | null = null;

export async function collectHealth(now: number): Promise<{
  samples: ServiceSample[];
  host: HostStats | null;
  database: "connected" | "disconnected";
  bot: HeartbeatSnapshot | null;
}> {
  const heartbeat = getStoredHeartbeat();
  const [api, mongo, website, consoleSite, hostResult] = await Promise.all([
    probeApi(),
    probeMongo(),
    probeSite("user_website", `${env.USER_WEB_URL}/api/health`, false),
    probeSite("console", `${env.CONSOLE_ORIGIN}/api/health`, true),
    probeHost(),
  ]);
  const samples = [
    api,
    mongo,
    ...botServiceSamples(heartbeat, now),
    website,
    consoleSite,
    hostResult.sample,
  ];
  return {
    samples,
    host: hostResult.host,
    database: mongo.status === "down" ? "disconnected" : "connected",
    bot: heartbeat,
  };
}

async function probeApi(): Promise<ServiceSample> {
  const started = performance.now();
  try {
    const lagMs = await eventLoopLagMs();
    const memory = process.memoryUsage();
    const uptimeSeconds = Math.round(process.uptime());
    const rssMb = Math.round(memory.rss / 1_048_576);
    const level = classifyLatency({ failed: false, latencyMs: lagMs, highMs: EVENT_LOOP_SLOW_MS });
    return makeSample(
      "api",
      level,
      lagMs,
      `lag ${lagMs}ms · rss ${rssMb} MB · up ${uptimeSeconds}s · ${API_VERSION}`,
      {
        eventLoopLagMs: lagMs,
        rssBytes: memory.rss,
        heapUsedBytes: memory.heapUsed,
        uptimeSeconds,
        version: API_VERSION,
      },
    );
  } catch {
    return makeSample("api", "down", elapsed(started), "event loop check failed", { version: API_VERSION });
  }
}

async function probeMongo(): Promise<ServiceSample> {
  const started = performance.now();
  const readyState = mongoose.connection.readyState;
  try {
    const db = mongoose.connection.db;
    if (!db || readyState !== 1) {
      return makeSample("mongodb", "down", elapsed(started), "disconnected", { readyState });
    }
    await db.command({ ping: 1 });
    const latencyMs = elapsed(started);
    const dataSizeBytes = await readDbSize(db);
    const level = classifyLatency({ failed: false, latencyMs, highMs: MONGO_SLOW_MS });
    const sizeLabel = dataSizeBytes === null ? "" : ` · ${Math.round(dataSizeBytes / 1_048_576)} MB`;
    return makeSample("mongodb", level, latencyMs, `ping ${latencyMs}ms · readyState 1${sizeLabel}`, {
      readyState: 1,
      dataSizeBytes,
    });
  } catch {
    return makeSample("mongodb", "down", elapsed(started), "ping failed", { readyState });
  }
}

async function probeSite(
  service: "user_website" | "console",
  url: string,
  acceptDegraded: boolean,
): Promise<ServiceSample> {
  const started = performance.now();
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      signal: timeoutSignal(HTTP_TIMEOUT_MS),
      headers: { accept: "application/json" },
    });
    const latencyMs = elapsed(started);
    if (!response.ok) {
      return makeSample(service, "down", latencyMs, `HTTP ${response.status}`, { httpStatus: response.status });
    }
    const status = await readStatus(response);
    if (status === "ok") {
      const level = classifyHttpProbe({
        failed: false,
        explicitDegraded: false,
        latencyMs,
        highMs: HTTP_SLOW_MS,
      });
      return makeSample(service, level, latencyMs, `${latencyMs}ms`, { httpStatus: response.status });
    }
    if (acceptDegraded && status === "degraded") {
      return makeSample(service, "degraded", latencyMs, `${latencyMs}ms · degraded`, { httpStatus: response.status });
    }
    return makeSample(service, "down", latencyMs, "unexpected status", { httpStatus: response.status });
  } catch (error) {
    const latencyMs = elapsed(started);
    const name = error instanceof Error ? error.name : "";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    return makeSample(service, "down", latencyMs, timedOut ? "timeout" : "unreachable", {});
  }
}

async function probeHost(): Promise<{ sample: ServiceSample; host: HostStats | null }> {
  try {
    const load = os.loadavg();
    const cpuCount = Math.max(1, os.cpus().length);
    const memoryTotalBytes = os.totalmem();
    const memoryFreeBytes = os.freemem();
    const disk = await readDisk();
    const memoryUsedRatio = memoryTotalBytes > 0 ? (memoryTotalBytes - memoryFreeBytes) / memoryTotalBytes : 1;
    const diskFreeRatio = disk && disk.total > 0 ? disk.free / disk.total : null;
    const level = classifyHost({
      failed: false,
      load1: load[0] ?? 0,
      cpuCount,
      memoryUsedRatio,
      diskFreeRatio,
    });
    const host: HostStats = {
      loadavg: [round1(load[0] ?? 0), round1(load[1] ?? 0), round1(load[2] ?? 0)],
      cpuCount,
      memoryTotalBytes,
      memoryFreeBytes,
      diskTotalBytes: disk?.total ?? null,
      diskFreeBytes: disk?.free ?? null,
      processUptimeSeconds: Math.round(process.uptime()),
      osUptimeSeconds: Math.round(os.uptime()),
    };
    const diskLabel = disk ? ` · disk ${Math.round(disk.free / 1_073_741_824)} GB free` : "";
    const line = `load ${host.loadavg[0].toFixed(2)} · mem ${Math.round(memoryUsedRatio * 100)}%${diskLabel}`;
    return {
      host,
      sample: makeSample("host", level, null, line, {
        load1: host.loadavg[0],
        load5: host.loadavg[1],
        load15: host.loadavg[2],
        cpuCount,
        memoryTotalBytes,
        memoryFreeBytes,
        diskTotalBytes: host.diskTotalBytes,
        diskFreeBytes: host.diskFreeBytes,
        processUptimeSeconds: host.processUptimeSeconds,
        osUptimeSeconds: host.osUptimeSeconds,
      }),
    };
  } catch {
    return {
      host: null,
      sample: makeSample("host", "down", null, "host metrics unavailable", {}),
    };
  }
}

function makeSample(
  service: ServiceSample["service"],
  status: ServiceSample["status"],
  latencyMs: number | null,
  detail: string,
  details: Record<string, unknown>,
): ServiceSample {
  return {
    service,
    status,
    latencyMs,
    detail: clipLine(detail),
    details,
  };
}

function eventLoopLagMs(): Promise<number> {
  const start = performance.now();
  return new Promise((resolve) => {
    setImmediate(() => {
      resolve(Math.max(0, Math.round(performance.now() - start)));
    });
  });
}

async function readDbSize(db: NonNullable<typeof mongoose.connection.db>): Promise<number | null> {
  const fresh = dbSizeCache !== null && Date.now() - dbSizeCache.at < DB_SIZE_INTERVAL_MS;
  if (fresh && dbSizeCache) return dbSizeCache.bytes;
  try {
    const stats = (await db.stats()) as { dataSize?: unknown };
    const bytes = typeof stats.dataSize === "number" && Number.isFinite(stats.dataSize) ? stats.dataSize : null;
    if (bytes === null) return dbSizeCache?.bytes ?? null;
    dbSizeCache = { bytes, at: Date.now() };
    return bytes;
  } catch {
    return dbSizeCache?.bytes ?? null;
  }
}

async function readDisk(): Promise<{ total: number; free: number } | null> {
  try {
    const fs = await import("node:fs/promises");
    const statfs = (fs as { statfs?: (path: string) => Promise<{ bsize: number | bigint; blocks: number | bigint; bavail: number | bigint }> }).statfs;
    if (typeof statfs !== "function") return null;
    const stats = await statfs(process.cwd());
    const bsize = Number(stats.bsize);
    const total = Number(stats.blocks) * bsize;
    const free = Number(stats.bavail) * bsize;
    if (!Number.isFinite(total) || !Number.isFinite(free) || total <= 0 || free < 0) return null;
    return { total, free };
  } catch {
    return null;
  }
}

async function readStatus(response: Response): Promise<string | null> {
  const text = await response.text();
  if (text.length > 4_000) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const status = (parsed as { status?: unknown }).status;
    return typeof status === "string" && status.length > 0 && status.length <= 32 ? status : null;
  } catch {
    return null;
  }
}

function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

function elapsed(started: number): number {
  return Math.max(0, Math.round(performance.now() - started));
}

function round1(value: number): number {
  return Math.round(value * 100) / 100;
}

function readPackageVersion(): string {
  try {
    const path = join(dirname(fileURLToPath(import.meta.url)), "../../../package.json");
    const parsed = JSON.parse(readFileSync(path, "utf8")) as { version?: unknown };
    if (typeof parsed.version === "string" && parsed.version.length > 0 && parsed.version.length <= 32) {
      return parsed.version;
    }
  } catch {
    return "0.0.0";
  }
  return "0.0.0";
}
