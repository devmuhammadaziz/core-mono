import type { AdminUserStats, AdminUsersPage, TelegramUserDTO } from "@core/shared-types";
import { Types } from "mongoose";
import { ApiError } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import { toCsv } from "../../lib/csv";
import { maskPhone } from "../../lib/phone-mask";
import { normalizePhone } from "../../lib/phone";
import type { RequestMeta } from "../../lib/request-meta";
import { escapeRegex, publicText } from "../../lib/search-text";
import { UserModel, type UserDocument } from "../../models/User";
import { enqueueJob } from "../jobs/jobs.service";
import { toTelegramUserDTO } from "../bot/bot.mappers";

const EXPORT_LIMIT = 5000;

type Actor = { id: string; username: string };

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function maskAdminUser(user: UserDocument): TelegramUserDTO {
  const dto = toTelegramUserDTO(user);
  if (!dto.phone) return dto;
  const masked = maskPhone(dto.phone);
  if (!masked) {
    const rest = { ...dto };
    delete rest.phone;
    return rest;
  }
  return { ...dto, phone: masked };
}

function userFilter(q: string | undefined): Record<string, unknown> {
  const filter: Record<string, unknown> = { role: { $ne: "admin" } };
  const query = q?.trim();
  if (!query) return filter;
  if (query.includes("$") || query.includes("\0")) {
    throw new ApiError(400, "INVALID_QUERY", "Query contains unsupported characters");
  }
  const rx = new RegExp(escapeRegex(query.slice(0, 80)), "i");
  const or: Record<string, unknown>[] = [
    { username: rx },
    { firstName: rx },
    { lastName: rx },
    { name: rx },
    { email: rx },
  ];
  const asNumber = Number(query);
  if (Number.isFinite(asNumber) && /^[0-9]+$/.test(query)) or.push({ telegramId: asNumber });
  const phone = normalizePhone(query);
  if (phone) or.push({ phone });
  filter.$or = or;
  return filter;
}

async function requireListedUser(id: string): Promise<UserDocument> {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "User id is invalid");
  }
  const user = await UserModel.findById(id);
  if (!user || user.role === "admin") {
    throw new ApiError(404, "USER_NOT_FOUND", "User not found");
  }
  return user;
}

export async function getAdminUserStats(): Promise<AdminUserStats> {
  const todayStart = startOfUtcDay(new Date());
  const base = { role: { $ne: "admin" } };
  const [total, today, withPhone] = await Promise.all([
    UserModel.countDocuments(base),
    UserModel.countDocuments({ ...base, registeredAt: { $gte: todayStart } }),
    UserModel.countDocuments({ ...base, phone: { $exists: true, $nin: [null, ""] } }),
  ]);
  return { total, today, withPhone };
}

export async function listAdminUsers(input: {
  q?: string;
  cursor?: string;
  limit: number;
}): Promise<AdminUsersPage> {
  const filter = userFilter(input.q);
  if (input.cursor) {
    const [createdAtRaw, id] = input.cursor.split("|");
    const createdAt = new Date(createdAtRaw ?? "");
    if (!Number.isNaN(createdAt.getTime()) && id && Types.ObjectId.isValid(id)) {
      const cursorId = new Types.ObjectId(id);
      filter.$and = [
        {
          $or: [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: cursorId } }],
        },
      ];
    }
  }

  const users = await UserModel.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(input.limit + 1)
    .lean();

  const slice = users.slice(0, input.limit);
  const data: TelegramUserDTO[] = slice.map((user) => maskAdminUser(user as UserDocument));

  const last = slice.at(-1);
  const nextCursor =
    users.length > input.limit && last
      ? `${(last.createdAt instanceof Date ? last.createdAt : new Date(last.createdAt as Date)).toISOString()}|${String(last._id)}`
      : undefined;

  return nextCursor ? { data, nextCursor } : { data };
}

export async function getAdminUser(id: string): Promise<TelegramUserDTO> {
  return maskAdminUser(await requireListedUser(id));
}

export async function revealUserPhone(id: string, actor: Actor, meta: RequestMeta): Promise<string> {
  const user = await requireListedUser(id);
  if (!user.phone) throw new ApiError(404, "PHONE_MISSING", "User has no phone");
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "user.reveal_phone",
    targetType: "user",
    targetId: String(user._id),
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return user.phone;
}

export async function setUserBlocked(
  id: string,
  isBlocked: boolean,
  actor: Actor,
  meta: RequestMeta,
): Promise<TelegramUserDTO> {
  const existing = await requireListedUser(id);
  const user = await UserModel.findOneAndUpdate(
    { _id: existing._id, role: { $ne: "admin" } },
    { $set: { isBlocked } },
    { new: true },
  );
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "User not found");
  }
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: isBlocked ? "user.block" : "user.unblock",
    targetType: "user",
    targetId: String(user._id),
    meta: { isBlocked },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return maskAdminUser(user);
}

export async function notifyUser(
  id: string,
  message: string,
  actor: Actor,
  meta: RequestMeta,
): Promise<{ jobId: string }> {
  const user = await requireListedUser(id);
  if (typeof user.telegramId !== "number") {
    throw new ApiError(422, "NO_TELEGRAM", "User has no Telegram linked");
  }
  const text = publicText(message, 1000);
  if (!text) throw new ApiError(422, "EMPTY_MESSAGE", "Message is empty");
  const job = await enqueueJob("notify_user", {
    userId: String(user._id),
    telegramId: user.telegramId,
    message: text,
  });
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "user.notify",
    targetType: "user",
    targetId: String(user._id),
    meta: { chars: text.length },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { jobId: job.id };
}

const EXPORT_HEADERS = [
  "id",
  "telegramId",
  "username",
  "name",
  "email",
  "phoneMasked",
  "language",
  "isBlocked",
  "listingsCount",
  "createdAt",
  "source",
  "googleLinked",
] as const;

export async function exportAdminUsers(
  q: string | undefined,
  actor: Actor,
  meta: RequestMeta,
): Promise<{ csv: string; truncated: boolean }> {
  const users = await UserModel.find(userFilter(q))
    .sort({ createdAt: -1, _id: -1 })
    .limit(EXPORT_LIMIT + 1)
    .lean();
  const truncated = users.length > EXPORT_LIMIT;
  const rows = users.slice(0, EXPORT_LIMIT).map((user) => {
    const dto = maskAdminUser(user as UserDocument);
    return [
      dto.id,
      dto.telegramId ?? "",
      dto.username ?? "",
      user.name,
      dto.email ?? "",
      dto.phone ?? "",
      dto.language,
      dto.isBlocked,
      dto.listingsCount,
      dto.createdAt,
      dto.source,
      dto.googleLinked ? "yes" : "no",
    ];
  });
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "user.export",
    targetType: "user",
    meta: { rows: rows.length },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { csv: toCsv(EXPORT_HEADERS, rows), truncated };
}
