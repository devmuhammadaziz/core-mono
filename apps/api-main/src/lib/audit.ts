import mongoose from "mongoose";
import { AuditLogModel } from "../models/AuditLog";

const META_JSON_MAX = 2000;

export type AuditMetaValue = string | number | boolean;

export type WriteAuditInput = {
  actorId: string;
  actorName: string;
  action: string;
  targetType?: string;
  targetId?: string;
  meta?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  adminTelegramId?: string;
  listingId?: mongoose.Types.ObjectId | string;
};

function clip(value: string | undefined, max: number): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.replace(/[\r\n\0]/g, " ").trim();
  if (!trimmed) {
    return undefined;
  }
  return trimmed.slice(0, max);
}

function sanitizeMeta(meta: Record<string, unknown> | undefined): Record<string, AuditMetaValue> | undefined {
  if (!meta) {
    return undefined;
  }
  const clean: Record<string, AuditMetaValue> = {};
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
  if (Object.keys(clean).length === 0) {
    return undefined;
  }
  if (JSON.stringify(clean).length > META_JSON_MAX) {
    return undefined;
  }
  return clean;
}

function asListingId(value: mongoose.Types.ObjectId | string | undefined): mongoose.Types.ObjectId | undefined {
  if (!value) {
    return undefined;
  }
  if (value instanceof mongoose.Types.ObjectId) {
    return value;
  }
  if (mongoose.isValidObjectId(value)) {
    return new mongoose.Types.ObjectId(value);
  }
  return undefined;
}

export async function writeAuditLog(input: WriteAuditInput): Promise<void> {
  const actorId = clip(input.actorId, 64);
  const actorName = clip(input.actorName, 120);
  const action = clip(input.action, 64);
  if (!actorId || !actorName || !action) {
    throw new Error("Audit log is missing actor or action");
  }

  await AuditLogModel.create({
    actorId,
    actorName,
    action,
    targetType: clip(input.targetType, 32),
    targetId: clip(input.targetId, 64),
    meta: sanitizeMeta(input.meta),
    ip: clip(input.ip, 64),
    userAgent: clip(input.userAgent, 256),
    at: new Date(),
    adminTelegramId: clip(input.adminTelegramId, 32),
    listingId: asListingId(input.listingId),
  });
}
