import type { AdminUserStats, AdminUsersPage, TelegramUserDTO } from "@core/shared-types";
import { Types } from "mongoose";
import { UserModel } from "../../models/User";
import type { UserDocument } from "../../models/User";
import { toTelegramUserDTO } from "../bot/bot.mappers";

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getAdminUserStats(): Promise<AdminUserStats> {
  const todayStart = startOfUtcDay(new Date());
  const [total, today, withPhone] = await Promise.all([
    UserModel.countDocuments({ telegramId: { $ne: null } }),
    UserModel.countDocuments({
      telegramId: { $ne: null },
      registeredAt: { $gte: todayStart },
    }),
    UserModel.countDocuments({
      telegramId: { $ne: null },
      phone: { $exists: true, $nin: [null, ""] },
    }),
  ]);

  return { total, today, withPhone };
}

export async function listAdminUsers(input: {
  q?: string;
  cursor?: string;
  limit: number;
}): Promise<AdminUsersPage> {
  const filter: Record<string, unknown> = {
    telegramId: { $ne: null },
  };

  const q = input.q?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { username: rx },
      { firstName: rx },
      { lastName: rx },
      { phone: rx },
      { name: rx },
    ];
    const asNumber = Number(q);
    if (Number.isFinite(asNumber)) {
      (filter.$or as Record<string, unknown>[]).push({ telegramId: asNumber });
    }
  }

  if (input.cursor) {
    const [createdAtRaw, id] = input.cursor.split("|");
    const createdAt = new Date(createdAtRaw ?? "");
    if (!Number.isNaN(createdAt.getTime()) && id && Types.ObjectId.isValid(id)) {
      const cursorId = new Types.ObjectId(id);
      filter.$and = [
        {
          $or: [
            { createdAt: { $lt: createdAt } },
            { createdAt, _id: { $lt: cursorId } },
          ],
        },
      ];
    }
  }

  const users = await UserModel.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(input.limit + 1)
    .lean();

  const slice = users.slice(0, input.limit);
  const data: TelegramUserDTO[] = slice
    .filter((user) => user.telegramId != null)
    .map((user) => toTelegramUserDTO(user as UserDocument));

  const last = slice.at(-1);
  const nextCursor =
    users.length > input.limit && last
      ? `${(last.createdAt instanceof Date
          ? last.createdAt
          : new Date(last.createdAt as Date)
        ).toISOString()}|${String(last._id)}`
      : undefined;

  return nextCursor ? { data, nextCursor } : { data };
}