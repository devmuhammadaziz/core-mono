import type { BotLanguage } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { normalizeKzPhone } from "../../lib/phone";
import { BotListingModel } from "../../models/BotListing";
import { UserModel, type UserDocument } from "../../models/User";
import { getAppSettings } from "../settings/settings.service";
import { toTelegramListingDTO, toTelegramUserDTO } from "./bot.mappers";

function displayName(input: {
  firstName?: string;
  lastName?: string;
  username?: string;
}): string {
  const parts = [input.firstName, input.lastName].filter(Boolean);
  if (parts.length > 0) {
    return parts.join(" ").trim();
  }
  if (input.username) {
    return input.username;
  }
  return "Telegram user";
}

export async function upsertTelegramUser(input: {
  telegramId: number;
  username?: string;
  firstName?: string;
  lastName?: string;
}) {
  const now = new Date();
  const name = displayName(input);
  const user = await UserModel.findOneAndUpdate(
    { telegramId: input.telegramId },
    {
      $set: {
        username: input.username,
        firstName: input.firstName,
        lastName: input.lastName,
        lastSeenAt: now,
        source: "telegram",
        name,
      },
      $setOnInsert: {
        telegramId: input.telegramId,
        language: "ru" as BotLanguage,
        phoneVerified: false,
        isBlocked: false,
        listingsCount: 0,
        role: "user",
        createdAt: now,
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  return toTelegramUserDTO(user);
}

export async function registerTelegramUser(
  telegramId: number,
  phone: string,
  language: BotLanguage
) {
  const normalized = normalizeKzPhone(phone);
  if (!normalized) {
    throw new ApiError(422, "INVALID_PHONE", "Phone must be a valid E.164 number");
  }

  const user = await UserModel.findOne({ telegramId });
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "Telegram user not found");
  }
  if (user.isBlocked) {
    throw new ApiError(403, "USER_BLOCKED", "User is blocked");
  }
  const settings = await getAppSettings();
  if (!settings.registrationsOpen && !user.phoneVerified) {
    throw new ApiError(403, "REGISTRATIONS_CLOSED", "Registrations are closed");
  }

  user.phone = normalized;
  user.phoneVerified = true;
  user.language = language;
  user.registeredAt = new Date();
  user.lastSeenAt = new Date();
  await user.save();

  return toTelegramUserDTO(user);
}

export async function patchTelegramUser(
  telegramId: number,
  patch: { language?: BotLanguage; phone?: string; lastSeenAt?: string }
) {
  const user = await UserModel.findOne({ telegramId });
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "Telegram user not found");
  }
  if (user.isBlocked) {
    throw new ApiError(403, "USER_BLOCKED", "User is blocked");
  }

  if (patch.language) {
    user.language = patch.language;
  }
  if (patch.phone !== undefined) {
    const normalized = normalizeKzPhone(patch.phone);
    if (!normalized) {
      throw new ApiError(422, "INVALID_PHONE", "Phone must be a valid E.164 number");
    }
    user.phone = normalized;
    user.phoneVerified = true;
  }
  if (patch.lastSeenAt) {
    user.lastSeenAt = new Date(patch.lastSeenAt);
  }

  await user.save();
  return toTelegramUserDTO(user);
}

export async function getTelegramUser(telegramId: number) {
  const user = await UserModel.findOne({ telegramId });
  if (!user || user.telegramId == null) {
    throw new ApiError(404, "USER_NOT_FOUND", "Telegram user not found");
  }
  return toTelegramUserDTO(user);
}

export async function getTelegramUserListings(telegramId: number, limit: number) {
  const user = await UserModel.findOne({ telegramId });
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "Telegram user not found");
  }

  const listings = await BotListingModel.find({ authorTelegramId: telegramId, deletedAt: null })
    .sort({ createdAt: -1 })
    .limit(limit);

  return listings.map((listing) => toTelegramListingDTO(listing));
}

export async function requireTelegramAuthor(
  telegramId: number
): Promise<UserDocument> {
  const user = await UserModel.findOne({ telegramId });
  if (!user) {
    throw new ApiError(404, "USER_NOT_FOUND", "Telegram user not found");
  }
  if (user.isBlocked) {
    throw new ApiError(403, "USER_BLOCKED", "User is blocked");
  }
  return user;
}