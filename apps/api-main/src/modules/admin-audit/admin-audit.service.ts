import type { AuditLogDTO, AuditLogPage } from "@core/shared-types";
import mongoose, { Types } from "mongoose";
import { ApiError } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import { toCsv } from "../../lib/csv";
import { decodeDateCursor, encodeDateCursor } from "../../lib/cursor";
import type { RequestMeta } from "../../lib/request-meta";
import { AuditLogModel, type AuditLogDocument } from "../../models/AuditLog";

const EXPORT_LIMIT = 5000;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/;

type AuditLean = {
  _id: Types.ObjectId;
  actorId: string;
  actorName: string;
  action: string;
  targetType?: string;
  targetId?: string;
  meta?: unknown;
  ip?: string;
  userAgent?: string;
  at: Date;
};

function clampLimit(limit: number): number {
  if (!Number.isFinite(limit)) {
    return 20;
  }
  return Math.min(24, Math.max(1, Math.floor(limit)));
}

function plainFilter(value: string | undefined, max: number): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  if (trimmed.includes("$") || trimmed.includes("\0")) {
    throw new ApiError(400, "INVALID_FILTER", "Filter contains unsupported characters");
  }
  return trimmed.slice(0, max);
}

function parseInstant(value: string | undefined, label: string): Date | undefined {
  const trimmed = plainFilter(value, 40);
  if (!trimmed) {
    return undefined;
  }
  if (!ISO_DATE.test(trimmed)) {
    throw new ApiError(400, "INVALID_DATE", `${label} must be an ISO date`);
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError(400, "INVALID_DATE", `${label} must be an ISO date`);
  }
  return date;
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readMeta(meta: unknown): Record<string, string | number | boolean> | undefined {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
    return undefined;
  }
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (!key || key.startsWith("$") || key.includes(".") || key.length > 40) {
      continue;
    }
    if (typeof value === "string") {
      clean[key] = value.slice(0, 200);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      clean[key] = value;
    } else if (typeof value === "boolean") {
      clean[key] = value;
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

function isAuditLean(value: unknown): value is AuditLean {
  if (!value || typeof value !== "object") {
    return false;
  }
  const doc = value as Record<string, unknown>;
  return (
    doc._id instanceof Types.ObjectId &&
    typeof doc.actorId === "string" &&
    typeof doc.actorName === "string" &&
    typeof doc.action === "string" &&
    doc.at instanceof Date
  );
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function toAuditDto(doc: AuditLean): AuditLogDTO {
  const dto: AuditLogDTO = {
    id: doc._id.toHexString(),
    actorId: doc.actorId,
    actorName: doc.actorName,
    action: doc.action,
    at: doc.at.toISOString(),
  };
  const targetType = optionalString(doc.targetType);
  const targetId = optionalString(doc.targetId);
  const ip = optionalString(doc.ip);
  const userAgent = optionalString(doc.userAgent);
  const meta = readMeta(doc.meta);
  if (targetType) dto.targetType = targetType;
  if (targetId) dto.targetId = targetId;
  if (ip) dto.ip = ip;
  if (userAgent) dto.userAgent = userAgent;
  if (meta) dto.meta = meta;
  return dto;
}

type AuditFilterInput = {
  actor?: string;
  action?: string;
  targetType?: string;
  from?: string;
  to?: string;
  q?: string;
  cursor?: string;
};

const AUDIT_SELECT = {
  actorId: 1,
  actorName: 1,
  action: 1,
  targetType: 1,
  targetId: 1,
  meta: 1,
  ip: 1,
  userAgent: 1,
  at: 1,
} as const;

function auditFilter(input: AuditFilterInput): mongoose.FilterQuery<AuditLogDocument> {
  const filter: mongoose.FilterQuery<AuditLogDocument> = {};
  const and: mongoose.FilterQuery<AuditLogDocument>[] = [];
  const actor = plainFilter(input.actor, 64);
  const action = plainFilter(input.action, 64);
  const targetType = plainFilter(input.targetType, 32);
  if (actor) filter.actorId = actor;
  if (action) filter.action = action;
  if (targetType) filter.targetType = targetType;

  const from = parseInstant(input.from, "from");
  const to = parseInstant(input.to, "to");
  if (from && to && from.getTime() > to.getTime()) {
    throw new ApiError(400, "INVALID_DATE", "from must be before to");
  }
  if (from || to) {
    const at: { $gte?: Date; $lte?: Date } = {};
    if (from) at.$gte = from;
    if (to) at.$lte = to;
    filter.at = at;
  }

  const q = plainFilter(input.q, 80);
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    and.push({
      $or: [{ actorName: pattern }, { action: pattern }, { targetId: pattern }, { targetType: pattern }],
    });
  }

  const cursor = decodeDateCursor(input.cursor);
  if (cursor) {
    and.push({
      $or: [{ at: { $lt: cursor.at } }, { at: cursor.at, _id: { $lt: cursor.id } }],
    });
  }
  if (and.length > 0) filter.$and = and;
  return filter;
}

export async function listAuditLogs(input: AuditFilterInput & { limit: number }): Promise<AuditLogPage> {
  const limit = clampLimit(input.limit);
  const raw: unknown = await AuditLogModel.find(auditFilter(input))
    .sort({ at: -1, _id: -1 })
    .limit(limit + 1)
    .select(AUDIT_SELECT)
    .lean();

  const docs = Array.isArray(raw) ? raw.filter(isAuditLean) : [];
  const page = docs.slice(0, limit);
  const last = page.at(-1);
  const nextCursor = docs.length > limit && last ? encodeDateCursor(last.at, last._id) : undefined;
  const data = page.map(toAuditDto);
  return nextCursor ? { data, nextCursor } : { data };
}

const EXPORT_HEADERS = ["at", "actor", "action", "targetType", "targetId", "ip", "meta"] as const;

export async function exportAuditLogs(
  input: Omit<AuditFilterInput, "cursor">,
  actor: { id: string; username: string },
  meta: RequestMeta,
): Promise<{ csv: string; truncated: boolean }> {
  const raw: unknown = await AuditLogModel.find(auditFilter(input))
    .sort({ at: -1, _id: -1 })
    .limit(EXPORT_LIMIT + 1)
    .select(AUDIT_SELECT)
    .lean();
  const docs = (Array.isArray(raw) ? raw.filter(isAuditLean) : []).slice(0, EXPORT_LIMIT + 1);
  const truncated = docs.length > EXPORT_LIMIT;
  const rows = docs.slice(0, EXPORT_LIMIT).map((doc) => {
    const dto = toAuditDto(doc);
    return [
      dto.at,
      dto.actorName,
      dto.action,
      dto.targetType ?? "",
      dto.targetId ?? "",
      dto.ip ?? "",
      dto.meta ? JSON.stringify(dto.meta) : "",
    ];
  });
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "audit.export",
    targetType: "audit",
    meta: { rows: rows.length },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { csv: toCsv(EXPORT_HEADERS, rows), truncated };
}

export async function recentAuditLogs(limit: number): Promise<AuditLogDTO[]> {
  const page = await listAuditLogs({ limit });
  return page.data;
}
