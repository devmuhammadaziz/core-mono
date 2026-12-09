import mongoose from "mongoose";
import type { AdminAlertDTO, HealthOverviewDTO, IncidentDTO, IncidentStatus } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { getDatabaseStatus } from "../../config/db";
import { AdminAlertModel } from "../../models/AdminAlert";
import { HealthSampleModel } from "../../models/HealthSample";
import { IncidentModel } from "../../models/Incident";
import {
  HEALTH_SERVICES,
  isHealthService,
  type HealthRange,
  type HealthServiceName,
} from "./health.constants";
import { parseHeartbeatDetails } from "./heartbeat.service";
import { fromStoredStatus, levelFromRank, toOverviewStatus, worstLevel } from "./health.rules";
import { getHealthSnapshot } from "./health.state";
import { recentDateKeys, uptimePercent } from "./health.time";
import type { HealthLevel, HealthSnapshot, HeartbeatSnapshot, HostStats, ServiceSample } from "./health.types";

const RANGE_MS: Record<HealthRange, number> = {
  "1h": 60 * 60 * 1000,
  "6h": 6 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  "90d": 90 * 24 * 60 * 60 * 1000,
};

const BUCKET_MS: Record<HealthRange, number> = {
  "1h": 30 * 1000,
  "6h": 60 * 1000,
  "24h": 5 * 60 * 1000,
  "7d": 60 * 60 * 1000,
  "30d": 6 * 60 * 60 * 1000,
  "90d": 24 * 60 * 60 * 1000,
};

export type ServiceView = {
  service: HealthServiceName;
  status: HealthLevel;
  latencyMs: number | null;
  lastChecked: string;
  detail: string;
  uptime90: Array<{ date: string; percent: number | null }>;
};

export type HealthOverviewData = HealthOverviewDTO & {
  state: HealthLevel;
  pending: boolean;
  services: ServiceView[];
  host: HostStats | null;
  bot: HeartbeatSnapshot | null;
  incidents: IncidentDTO[];
};

export async function getHealthOverview(): Promise<HealthOverviewData> {
  const live = getHealthSnapshot();
  const restored = live ?? (await readLatestSnapshot());
  const uptime = await loadUptime();
  const checkedAt = restored?.checkedAt ?? new Date().toISOString();
  const services = (restored?.services ?? []).map((sample) => toServiceView(sample, checkedAt, uptime));
  const state = services.length > 0 ? worstLevel(services.map((service) => service.status)) : "degraded";
  const mongo = services.find((service) => service.service === "mongodb");
  const [openIncidents, openAlerts, incidents] = await Promise.all([
    countOpenIncidents(),
    countOpenAlerts(),
    listOpenIncidents(),
  ]);

  return {
    status: services.length > 0 ? toOverviewStatus(state) : "degraded",
    state,
    pending: services.length === 0,
    database: restored?.database ?? getDatabaseStatus(),
    latencyMs: mongo?.latencyMs ?? null,
    botLastSeenAt: restored?.bot?.receivedAt ?? null,
    openIncidents,
    openAlerts,
    checkedAt,
    services,
    host: restored?.host ?? null,
    bot: restored?.bot ?? null,
    incidents,
  };
}

export async function getHealthHistory(service: HealthServiceName, range: HealthRange) {
  const since = new Date(Date.now() - RANGE_MS[range]);
  const bucket = BUCKET_MS[range];
  const rows = await HealthSampleModel.aggregate<HistoryRow>([
    { $match: { service, at: { $gte: since } } },
    { $sort: { at: 1 } },
    {
      $group: {
        _id: {
          $toDate: {
            $subtract: [{ $toLong: "$at" }, { $mod: [{ $toLong: "$at" }, bucket] }],
          },
        },
        at: { $last: "$at" },
        latencyMs: { $avg: "$latencyMs" },
        rank: {
          $max: {
            $switch: {
              branches: [
                { case: { $eq: ["$status", "down"] }, then: 2 },
                { case: { $eq: ["$status", "degraded"] }, then: 1 },
              ],
              default: 0,
            },
          },
        },
        detail: { $last: "$details.line" },
      },
    },
    { $sort: { at: 1 } },
  ]);

  return {
    data: rows.map((row) => ({
      at: row.at instanceof Date ? row.at.toISOString() : new Date(row.at).toISOString(),
      status: levelFromRank(typeof row.rank === "number" ? row.rank : 0),
      latencyMs: typeof row.latencyMs === "number" && Number.isFinite(row.latencyMs) ? Math.round(row.latencyMs) : null,
      detail: typeof row.detail === "string" ? row.detail : "",
    })),
    service,
    range,
    from: since.toISOString(),
    to: new Date().toISOString(),
  };
}

export async function listIncidents(query: { status?: IncidentStatus; cursor?: string; limit: number }) {
  if (!query.cursor && !query.status) {
    const [open, resolved] = await Promise.all([
      IncidentModel.find({ status: { $in: ["open", "acknowledged"] } })
        .sort({ openedAt: -1 })
        .limit(50)
        .lean(),
      IncidentModel.find({ status: "resolved" }).sort({ resolvedAt: -1, _id: -1 }).limit(10).lean(),
    ]);
    return { data: [...open, ...resolved].map(toIncidentDTO) };
  }

  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.cursor) {
    const cursor = decodeTimeCursor(query.cursor);
    if (!cursor) throw new ApiError(400, "INVALID_CURSOR", "Cursor is invalid");
    filter.$or = [
      { openedAt: { $lt: cursor.at } },
      { openedAt: cursor.at, _id: { $lt: new mongoose.Types.ObjectId(cursor.id) } },
    ];
  }
  const docs = await IncidentModel.find(filter).sort({ openedAt: -1, _id: -1 }).limit(query.limit + 1).lean();
  const page = docs.slice(0, query.limit);
  const last = page[page.length - 1];
  return {
    data: page.map(toIncidentDTO),
    nextCursor: docs.length > query.limit && last ? encodeTimeCursor(last.openedAt, String(last._id)) : undefined,
  };
}

export async function listAlerts(query: { status?: "open" | "acknowledged" | "resolved"; cursor?: string; limit: number }) {
  const clauses: Record<string, unknown>[] = [];
  if (query.status) clauses.push({ status: query.status });
  if (query.cursor) {
    const cursor = decodeTimeCursor(query.cursor);
    if (!cursor) throw new ApiError(400, "INVALID_CURSOR", "Cursor is invalid");
    clauses.push({
      $or: [
        { createdAt: { $lt: cursor.at } },
        { createdAt: cursor.at, _id: { $lt: new mongoose.Types.ObjectId(cursor.id) } },
      ],
    });
  }
  const filter = clauses.length > 0 ? { $and: clauses } : {};
  const docs = await AdminAlertModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(query.limit + 1).lean();
  const page = docs.slice(0, query.limit);
  const last = page[page.length - 1];
  return {
    data: page.map(toAlertDTO),
    nextCursor: docs.length > query.limit && last ? encodeTimeCursor(last.createdAt, String(last._id)) : undefined,
  };
}

export async function markAlertsRead(ids: string[] | undefined): Promise<number> {
  const filter: Record<string, unknown> = { status: "open" };
  if (ids) {
    filter._id = { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) };
  }
  const result = await AdminAlertModel.updateMany(filter, {
    $set: { status: "acknowledged", acknowledgedAt: new Date() },
  });
  return result.modifiedCount;
}

function toServiceView(
  sample: ServiceSample,
  checkedAt: string,
  uptime: Map<string, Map<string, { ok: number; total: number }>>,
): ServiceView {
  const days = recentDateKeys(new Date(checkedAt), 90);
  const buckets = uptime.get(sample.service);
  return {
    service: sample.service,
    status: sample.status,
    latencyMs: sample.latencyMs,
    lastChecked: sample.sampledAt ?? checkedAt,
    detail: sample.detail,
    uptime90: days.map((date) => {
      const bucket = buckets?.get(date);
      return { date, percent: bucket ? uptimePercent(bucket.ok, bucket.total) : null };
    }),
  };
}

async function readLatestSnapshot(): Promise<HealthSnapshot | null> {
  try {
    const docs = await Promise.all(
      HEALTH_SERVICES.map((service) => HealthSampleModel.findOne({ service }).sort({ at: -1 }).lean()),
    );
    const services: ServiceSample[] = [];
    let latest = 0;
    let database: "connected" | "disconnected" = getDatabaseStatus();
    let host: HostStats | null = null;
    let bot: HeartbeatSnapshot | null = null;
    for (const doc of docs) {
      if (!doc) continue;
      const sample = sampleFromDoc(doc);
      if (!sample) continue;
      services.push(sample);
      const at = doc.at instanceof Date ? doc.at.getTime() : 0;
      if (at > latest) latest = at;
      if (sample.service === "mongodb") database = sample.status === "down" ? "disconnected" : "connected";
      if (sample.service === "host") host = hostFromDetails(doc.details);
      if (sample.service === "telegram_bot") bot = parseHeartbeatDetails(doc.details);
    }
    if (services.length === 0) return null;
    return {
      checkedAt: new Date(latest || Date.now()).toISOString(),
      database,
      services,
      host,
      bot,
    };
  } catch (error) {
    logDb("latest samples", error);
    return null;
  }
}

async function loadUptime(): Promise<Map<string, Map<string, { ok: number; total: number }>>> {
  const map = new Map<string, Map<string, { ok: number; total: number }>>();
  try {
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const rows = await HealthSampleModel.aggregate<UptimeRow>([
      { $match: { at: { $gte: since }, service: { $in: [...HEALTH_SERVICES] } } },
      {
        $group: {
          _id: {
            service: "$service",
            day: { $dateToString: { format: "%Y-%m-%d", date: "$at", timezone: "Asia/Almaty" } },
          },
          total: { $sum: 1 },
          ok: { $sum: { $cond: [{ $eq: ["$status", "ok"] }, 1, 0] } },
        },
      },
    ]);
    for (const row of rows) {
      const service = row._id?.service;
      const day = row._id?.day;
      if (typeof service !== "string" || !isHealthService(service) || typeof day !== "string") continue;
      const buckets = map.get(service) ?? new Map<string, { ok: number; total: number }>();
      buckets.set(day, { ok: row.ok ?? 0, total: row.total ?? 0 });
      map.set(service, buckets);
    }
  } catch (error) {
    logDb("uptime", error);
  }
  return map;
}

async function countOpenIncidents(): Promise<number> {
  try {
    return await IncidentModel.countDocuments({ status: { $in: ["open", "acknowledged"] } });
  } catch (error) {
    logDb("incident count", error);
    return 0;
  }
}

async function countOpenAlerts(): Promise<number> {
  try {
    return await AdminAlertModel.countDocuments({ status: "open" });
  } catch (error) {
    logDb("alert count", error);
    return 0;
  }
}

async function listOpenIncidents(): Promise<IncidentDTO[]> {
  try {
    const docs = await IncidentModel.find({ status: { $in: ["open", "acknowledged"] } })
      .sort({ openedAt: -1 })
      .limit(20)
      .lean();
    return docs.map(toIncidentDTO);
  } catch (error) {
    logDb("open incidents", error);
    return [];
  }
}

type LeanIncident = {
  _id: mongoose.Types.ObjectId;
  title: string;
  summary: string;
  severity: IncidentDTO["severity"];
  status: IncidentDTO["status"];
  source: string;
  openedAt: Date;
  acknowledgedAt?: Date | null;
  resolvedAt?: Date | null;
  updatedAt: Date;
};

type LeanAlert = {
  _id: mongoose.Types.ObjectId;
  title: string;
  message: string;
  severity: AdminAlertDTO["severity"];
  status: AdminAlertDTO["status"];
  source: string;
  incidentId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  acknowledgedAt?: Date | null;
  resolvedAt?: Date | null;
};

function toIncidentDTO(doc: LeanIncident): IncidentDTO {
  return {
    id: String(doc._id),
    title: doc.title,
    summary: doc.summary,
    severity: doc.severity,
    status: doc.status,
    source: doc.source,
    openedAt: doc.openedAt.toISOString(),
    acknowledgedAt: doc.acknowledgedAt instanceof Date ? doc.acknowledgedAt.toISOString() : undefined,
    resolvedAt: doc.resolvedAt instanceof Date ? doc.resolvedAt.toISOString() : undefined,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function toAlertDTO(doc: LeanAlert): AdminAlertDTO {
  return {
    id: String(doc._id),
    title: doc.title,
    message: doc.message,
    severity: doc.severity,
    status: doc.status,
    source: doc.source,
    incidentId: doc.incidentId ? String(doc.incidentId) : undefined,
    createdAt: doc.createdAt.toISOString(),
    acknowledgedAt: doc.acknowledgedAt instanceof Date ? doc.acknowledgedAt.toISOString() : undefined,
    resolvedAt: doc.resolvedAt instanceof Date ? doc.resolvedAt.toISOString() : undefined,
  };
}

function sampleFromDoc(doc: {
  service?: string;
  status?: string;
  latencyMs?: number | null;
  details?: unknown;
  at?: Date;
}): ServiceSample | null {
  if (!doc.service || !isHealthService(doc.service)) return null;
  if (doc.status !== "ok" && doc.status !== "degraded" && doc.status !== "down") return null;
  const details = asRecord(doc.details);
  return {
    service: doc.service,
    status: fromStoredStatus(doc.status),
    latencyMs: typeof doc.latencyMs === "number" && Number.isFinite(doc.latencyMs) ? doc.latencyMs : null,
    detail: typeof details.line === "string" ? details.line : "",
    details,
    sampledAt: doc.at instanceof Date ? doc.at.toISOString() : undefined,
  };
}

function hostFromDetails(details: unknown): HostStats | null {
  const row = asRecord(details);
  const load1 = num(row.load1);
  const load5 = num(row.load5);
  const load15 = num(row.load15);
  const cpuCount = num(row.cpuCount);
  const memoryTotalBytes = num(row.memoryTotalBytes);
  const memoryFreeBytes = num(row.memoryFreeBytes);
  if (
    load1 === null ||
    load5 === null ||
    load15 === null ||
    cpuCount === null ||
    memoryTotalBytes === null ||
    memoryFreeBytes === null
  ) {
    return null;
  }
  return {
    loadavg: [load1, load5, load15],
    cpuCount,
    memoryTotalBytes,
    memoryFreeBytes,
    diskTotalBytes: num(row.diskTotalBytes),
    diskFreeBytes: num(row.diskFreeBytes),
    processUptimeSeconds: num(row.processUptimeSeconds) ?? 0,
    osUptimeSeconds: num(row.osUptimeSeconds) ?? 0,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

type UptimeRow = {
  _id?: { service?: string; day?: string };
  total?: number;
  ok?: number;
};

type HistoryRow = {
  at: Date | string;
  latencyMs: number | null;
  rank: number;
  detail?: unknown;
};

function encodeTimeCursor(at: Date, id: string): string {
  return Buffer.from(`${at.getTime()}.${id}`).toString("base64url");
}

function decodeTimeCursor(cursor: string): { at: Date; id: string } | null {
  if (cursor.length < 8 || cursor.length > 200) return null;
  let raw = "";
  try {
    raw = Buffer.from(cursor, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const split = raw.indexOf(".");
  if (split <= 0) return null;
  const ms = Number(raw.slice(0, split));
  const id = raw.slice(split + 1);
  if (!Number.isInteger(ms) || ms <= 0 || !/^[a-fA-F0-9]{24}$/.test(id)) return null;
  return { at: new Date(ms), id };
}

function logDb(scope: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "Error";
  console.error(`[health] ${scope} failed: ${name}`);
}
