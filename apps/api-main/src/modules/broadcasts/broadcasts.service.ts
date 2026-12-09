import type {
  BroadcastAudience,
  BroadcastDTO,
  BroadcastPage,
  BroadcastPreviewDTO,
  BroadcastRecipientPage,
  BroadcastStatus,
} from "@core/shared-types";
import { Types } from "mongoose";
import { ApiError } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import { decodeDateCursor, encodeDateCursor } from "../../lib/cursor";
import type { RequestMeta } from "../../lib/request-meta";
import { sanitizeBroadcastHtml } from "../../lib/sanitize-broadcast-html";
import { publicText } from "../../lib/search-text";
import { AdminUserModel } from "../../models/AdminUser";
import { BroadcastModel, type BroadcastDocument } from "../../models/Broadcast";
import { UserModel } from "../../models/User";
import { enqueueJob } from "../jobs/jobs.service";
import { staffAudienceFilter, userAudienceFilter } from "./audience";

type Actor = { id: string; username: string };

const EDITABLE: readonly BroadcastStatus[] = ["draft", "scheduled"];

function iso(value: Date | undefined | null): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toDto(doc: BroadcastDocument): BroadcastDTO {
  const dto: BroadcastDTO = {
    id: String(doc._id),
    title: doc.title,
    bodyHtml: doc.bodyHtml,
    audience: doc.audience,
    status: doc.status,
    createdBy: String(doc.createdBy),
    targeted: doc.targeted,
    sent: doc.sent,
    failed: doc.failed,
    createdAt: iso(doc.createdAt) ?? new Date().toISOString(),
    updatedAt: iso(doc.updatedAt) ?? new Date().toISOString(),
  };
  const scheduledAt = iso(doc.scheduledAt);
  const sentAt = iso(doc.sentAt);
  if (scheduledAt) dto.scheduledAt = scheduledAt;
  if (sentAt) dto.sentAt = sentAt;
  return dto;
}

function parseId(id: string): Types.ObjectId {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Broadcast id is invalid");
  }
  return new Types.ObjectId(id);
}

async function requireBroadcast(id: string): Promise<BroadcastDocument> {
  const doc = await BroadcastModel.findById(parseId(id));
  if (!doc) throw new ApiError(404, "BROADCAST_NOT_FOUND", "Broadcast not found");
  return doc;
}

function cleanBody(html: string): string {
  const sanitized = sanitizeBroadcastHtml(html).trim();
  if (!sanitized) {
    throw new ApiError(422, "EMPTY_BODY", "Broadcast body is empty after sanitizing");
  }
  return sanitized.slice(0, 8000);
}

function cleanTitle(title: string): string {
  const value = publicText(title, 120);
  if (!value) throw new ApiError(422, "EMPTY_TITLE", "Title is required");
  return value;
}

function parseSchedule(value: string | null | undefined): { status: "draft" | "scheduled"; scheduledAt?: Date } {
  if (value === undefined) return { status: "draft" };
  if (value === null || value === "") return { status: "draft" };
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() < Date.now() + 30_000) {
    throw new ApiError(422, "INVALID_SCHEDULE", "scheduledAt must be at least 30 seconds in the future");
  }
  return { status: "scheduled", scheduledAt: date };
}

async function audit(
  actor: Actor,
  meta: RequestMeta,
  action: string,
  id: string,
  extra?: Record<string, string | number | boolean>,
): Promise<void> {
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action,
    targetType: "broadcast",
    targetId: id,
    meta: extra,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}

function personLabel(name: string | undefined, username: string | undefined, telegramId: number | undefined): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed.slice(0, 80);
  if (username) return `@${username.replace(/^@/, "")}`.slice(0, 80);
  return telegramId ? String(telegramId) : "User";
}

export async function countAudience(audience: BroadcastAudience): Promise<number> {
  if (audience === "staff") {
    return AdminUserModel.countDocuments(staffAudienceFilter());
  }
  return UserModel.countDocuments(userAudienceFilter(audience));
}

async function sampleAudience(audience: BroadcastAudience): Promise<{ id: string; label: string }[]> {
  if (audience === "staff") {
    const rows = await AdminUserModel.find(staffAudienceFilter())
      .sort({ createdAt: -1 })
      .limit(5)
      .select({ username: 1, telegramId: 1 })
      .lean();
    return rows.map((row) => ({
      id: String(row._id),
      label: personLabel(undefined, row.username, row.telegramId ?? undefined),
    }));
  }
  const rows = await UserModel.find(userAudienceFilter(audience))
    .sort({ createdAt: -1 })
    .limit(5)
    .select({ name: 1, username: 1, telegramId: 1 })
    .lean();
  return rows.map((row) => ({
    id: String(row._id),
    label: personLabel(row.name, row.username ?? undefined, row.telegramId ?? undefined),
  }));
}

export async function listBroadcasts(input: { cursor?: string; limit: number }): Promise<BroadcastPage> {
  const limit = Math.min(24, Math.max(1, Math.floor(input.limit)));
  const filter: Record<string, unknown> = {};
  const cursor = decodeDateCursor(input.cursor);
  if (cursor) {
    filter.$or = [{ createdAt: { $lt: cursor.at } }, { createdAt: cursor.at, _id: { $lt: cursor.id } }];
  }
  const docs = await BroadcastModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1);
  const page = docs.slice(0, limit);
  const last = page.at(-1);
  const nextCursor =
    docs.length > limit && last ? encodeDateCursor(last.createdAt ?? new Date(), last._id) : undefined;
  return nextCursor ? { data: page.map(toDto), nextCursor } : { data: page.map(toDto) };
}

export async function getBroadcast(id: string): Promise<BroadcastDTO> {
  return toDto(await requireBroadcast(id));
}

export async function createBroadcast(
  input: { title: string; bodyHtml: string; audience: BroadcastAudience; scheduledAt?: string },
  actor: Actor,
  meta: RequestMeta,
): Promise<BroadcastDTO> {
  const schedule = parseSchedule(input.scheduledAt);
  const now = new Date();
  const doc = await BroadcastModel.create({
    title: cleanTitle(input.title),
    bodyHtml: cleanBody(input.bodyHtml),
    audience: input.audience,
    status: schedule.status,
    scheduledAt: schedule.scheduledAt,
    createdBy: actor.id,
    targeted: 0,
    sent: 0,
    failed: 0,
    createdAt: now,
    updatedAt: now,
  });
  await audit(actor, meta, "broadcast.create", String(doc._id), { audience: input.audience });
  return toDto(doc);
}

export async function updateBroadcast(
  id: string,
  input: {
    title?: string;
    bodyHtml?: string;
    audience?: BroadcastAudience;
    scheduledAt?: string | null;
  },
  actor: Actor,
  meta: RequestMeta,
): Promise<BroadcastDTO> {
  const doc = await requireBroadcast(id);
  if (!EDITABLE.includes(doc.status)) {
    throw new ApiError(409, "INVALID_STATUS", "Only a draft can be edited");
  }
  const $set: Record<string, string | Date> = { updatedAt: new Date() };
  const $unset: Record<string, 1> = {};
  if (input.title !== undefined) $set.title = cleanTitle(input.title);
  if (input.bodyHtml !== undefined) $set.bodyHtml = cleanBody(input.bodyHtml);
  if (input.audience !== undefined) $set.audience = input.audience;
  if (input.scheduledAt !== undefined) {
    const schedule = parseSchedule(input.scheduledAt);
    $set.status = schedule.status;
    if (schedule.scheduledAt) $set.scheduledAt = schedule.scheduledAt;
    else $unset.scheduledAt = 1;
  }
  if (Object.keys($set).length === 1 && Object.keys($unset).length === 0) {
    throw new ApiError(400, "EMPTY_PATCH", "No broadcast fields to update");
  }
  const updated = await BroadcastModel.findOneAndUpdate(
    { _id: doc._id, status: { $in: EDITABLE } },
    Object.keys($unset).length > 0 ? { $set, $unset } : { $set },
    { new: true },
  );
  if (!updated) {
    throw new ApiError(409, "INVALID_STATUS", "Only a draft can be edited");
  }
  await audit(actor, meta, "broadcast.update", String(updated._id));
  return toDto(updated);
}

export async function deleteBroadcast(id: string, actor: Actor, meta: RequestMeta): Promise<void> {
  const deleted = await BroadcastModel.findOneAndDelete({ _id: parseId(id), status: "draft" });
  if (!deleted) {
    const exists = await BroadcastModel.exists({ _id: parseId(id) });
    if (!exists) throw new ApiError(404, "BROADCAST_NOT_FOUND", "Broadcast not found");
    throw new ApiError(409, "INVALID_STATUS", "Only a draft can be deleted");
  }
  await audit(actor, meta, "broadcast.delete", String(deleted._id));
}

export async function previewBroadcast(id: string): Promise<BroadcastPreviewDTO> {
  const doc = await requireBroadcast(id);
  const [count, sample] = await Promise.all([countAudience(doc.audience), sampleAudience(doc.audience)]);
  return { count, sample };
}

export async function testBroadcast(
  id: string,
  telegramId: number,
  actor: Actor,
  meta: RequestMeta,
): Promise<BroadcastDTO> {
  if (!Number.isInteger(telegramId) || telegramId <= 0) {
    throw new ApiError(422, "INVALID_TELEGRAM_ID", "telegramId is invalid");
  }
  const doc = await requireBroadcast(id);
  if (doc.status === "cancelled") {
    throw new ApiError(409, "INVALID_STATUS", "A cancelled broadcast cannot be tested");
  }
  const knownUser = await UserModel.exists({ telegramId });
  const knownAdmin = knownUser ? null : await AdminUserModel.exists({ telegramId });
  if (!knownUser && !knownAdmin) {
    throw new ApiError(404, "USER_NOT_FOUND", "Telegram recipient was not found");
  }
  await enqueueJob("broadcast_test", {
    broadcastId: String(doc._id),
    telegramId,
  });
  await audit(actor, meta, "broadcast.test", String(doc._id), { telegramId });
  return toDto(doc);
}

export async function sendBroadcast(
  id: string,
  confirmCount: number,
  actor: Actor,
  meta: RequestMeta,
): Promise<BroadcastDTO> {
  if (!Number.isInteger(confirmCount) || confirmCount < 0) {
    throw new ApiError(422, "INVALID_CONFIRM", "confirmCount is invalid");
  }
  const existing = await requireBroadcast(id);
  if (existing.status === "sending" || existing.status === "sent") {
    return toDto(existing);
  }
  if (!EDITABLE.includes(existing.status)) {
    throw new ApiError(409, "INVALID_STATUS", "Only a draft can be sent");
  }
  const count = await countAudience(existing.audience);
  if (count === 0) throw new ApiError(422, "EMPTY_AUDIENCE", "Audience is empty");
  if (count !== confirmCount) {
    throw new ApiError(409, "CONFIRM_MISMATCH", "confirmCount does not match the audience");
  }
  const now = new Date();
  const updated = await BroadcastModel.findOneAndUpdate(
    { _id: existing._id, status: { $in: EDITABLE } },
    { $set: { status: "sending", targeted: count, sent: 0, failed: 0, sentAt: now, updatedAt: now } },
    { new: true },
  );
  if (!updated) return getBroadcast(id);
  try {
    await enqueueJob("broadcast_send", { broadcastId: String(updated._id) });
  } catch (error) {
    await BroadcastModel.updateOne(
      { _id: updated._id, status: "sending" },
      { $set: { status: existing.status, updatedAt: new Date() } },
    );
    throw error;
  }
  await audit(actor, meta, "broadcast.send", String(updated._id), { targeted: count });
  return toDto(updated);
}

export async function cancelBroadcast(id: string, actor: Actor, meta: RequestMeta): Promise<BroadcastDTO> {
  const doc = await requireBroadcast(id);
  if (doc.status === "cancelled") return toDto(doc);
  if (doc.status === "sent" || doc.status === "failed") {
    throw new ApiError(409, "INVALID_STATUS", "This broadcast can no longer be cancelled");
  }
  const updated = await BroadcastModel.findOneAndUpdate(
    { _id: doc._id, status: { $in: ["draft", "scheduled", "sending"] } },
    { $set: { status: "cancelled", updatedAt: new Date() } },
    { new: true },
  );
  if (!updated) return getBroadcast(id);
  await audit(actor, meta, "broadcast.cancel", String(updated._id));
  return toDto(updated);
}

export async function listRecipients(
  id: string,
  cursorRaw: string | undefined,
  limitRaw: number,
): Promise<BroadcastRecipientPage> {
  const doc = await requireBroadcast(id);
  if (doc.status !== "sending") {
    throw new ApiError(409, "INVALID_STATUS", "Recipients are available while a broadcast is sending");
  }
  const limit = Math.min(100, Math.max(1, Math.floor(limitRaw)));
  const cursor = decodeDateCursor(cursorRaw);
  const pageFilter = cursor
    ? {
        $or: [{ createdAt: { $gt: cursor.at } }, { createdAt: cursor.at, _id: { $gt: cursor.id } }],
      }
    : {};

  if (doc.audience === "staff") {
    const rows = await AdminUserModel.find({ ...staffAudienceFilter(), ...pageFilter })
      .sort({ createdAt: 1, _id: 1 })
      .limit(limit + 1)
      .select({ telegramId: 1, createdAt: 1 })
      .lean();
    return recipientPage(rows, limit);
  }

  const rows = await UserModel.find({ ...userAudienceFilter(doc.audience), ...pageFilter })
    .sort({ createdAt: 1, _id: 1 })
    .limit(limit + 1)
    .select({ telegramId: 1, createdAt: 1 })
    .lean();
  return recipientPage(rows, limit);
}

function recipientPage(
  rows: { _id: Types.ObjectId; telegramId?: number | null; createdAt?: Date | null }[],
  limit: number,
): BroadcastRecipientPage {
  const page = rows.slice(0, limit).flatMap((row) => {
    if (typeof row.telegramId !== "number") return [];
    return [{ telegramId: row.telegramId }];
  });
  const last = rows.slice(0, limit).at(-1);
  const nextCursor =
    rows.length > limit && last?.createdAt
      ? encodeDateCursor(last.createdAt, last._id)
      : undefined;
  return nextCursor ? { data: page, nextCursor } : { data: page };
}

export async function recordBroadcastProgress(
  id: string,
  sentDelta: number,
  failedDelta: number,
  done: boolean,
): Promise<BroadcastDTO> {
  if (!Number.isInteger(sentDelta) || !Number.isInteger(failedDelta) || sentDelta < 0 || failedDelta < 0) {
    throw new ApiError(422, "INVALID_PROGRESS", "Progress deltas are invalid");
  }
  if (sentDelta > 1000 || failedDelta > 1000) {
    throw new ApiError(422, "INVALID_PROGRESS", "Progress deltas are invalid");
  }
  const updated = await BroadcastModel.findOneAndUpdate(
    { _id: parseId(id), status: "sending" },
    { $inc: { sent: sentDelta, failed: failedDelta }, $set: { updatedAt: new Date() } },
    { new: true },
  );
  if (!updated) {
    const existing = await BroadcastModel.findById(parseId(id));
    if (!existing) throw new ApiError(404, "BROADCAST_NOT_FOUND", "Broadcast not found");
    if (existing.status === "cancelled") {
      throw new ApiError(409, "BROADCAST_CANCELLED", "Broadcast was cancelled");
    }
    throw new ApiError(409, "INVALID_STATUS", "Broadcast is not sending");
  }
  if (!done) return toDto(updated);
  const next = updated.sent === 0 && updated.failed > 0 ? "failed" : "sent";
  const finished = await BroadcastModel.findOneAndUpdate(
    { _id: updated._id, status: "sending" },
    { $set: { status: next, updatedAt: new Date() } },
    { new: true },
  );
  return toDto(finished ?? updated);
}
