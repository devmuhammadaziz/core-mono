import { createHash, randomBytes } from "node:crypto";
import type { CityId, District, ListingDraft } from "@core/shared-types";
import { isValidCityDistrict } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import { normalizeKzPhone } from "../../lib/phone";
import { BotListingModel, type BotListingDocument } from "../../models/BotListing";
import { UserModel } from "../../models/User";
import { getAppSettings } from "../settings/settings.service";
import { listingLimitBlock, postingBlockReason } from "../settings/settings.rules";
import { toTelegramListingDTO } from "./bot.mappers";
import { requireTelegramAuthor } from "./bot.users.service";

const LISTING_TTL_DAYS = 30;

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function generateListingCode(): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const bytes = randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[bytes[i]! % alphabet.length];
  }
  return `AD-${suffix}`;
}

function buildContentHash(draft: ListingDraft): string {
  const payload = `${draft.contactPhone}|${draft.city}|${draft.address}|${draft.price}|${draft.dealType}`;
  return createHash("sha256").update(payload).digest("hex");
}

async function writeAudit(
  adminTelegramId: string,
  action: string,
  listingId: BotListingDocument["_id"],
): Promise<void> {
  await writeAuditLog({
    actorId: adminTelegramId,
    actorName: `telegram:${adminTelegramId}`,
    action,
    targetType: "listing",
    targetId: String(listingId),
    adminTelegramId,
    listingId,
  });
}

async function uniqueListingCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateListingCode();
    const exists = await BotListingModel.exists({ code });
    if (!exists) {
      return code;
    }
  }
  throw new ApiError(500, "CODE_GENERATION_FAILED", "Could not generate listing code");
}

export async function createBotListing(telegramId: number, draft: ListingDraft) {
  const user = await requireTelegramAuthor(telegramId);
  const settings = await getAppSettings();
  const blocked = postingBlockReason({
    maintenanceMode: settings.maintenanceMode,
    maintenanceMessage: settings.maintenanceMessage,
    listingsOpen: settings.listingsOpen,
  });
  if (blocked) {
    throw new ApiError(blocked.status, blocked.code, blocked.message);
  }

  const phone = normalizeKzPhone(draft.contactPhone);
  if (!phone) {
    throw new ApiError(422, "INVALID_PHONE", "Contact phone must be a valid E.164 number");
  }

  const city = (draft.city || "astana") as CityId;
  const district = draft.district as District;
  if (!isValidCityDistrict(city, district)) {
    throw new ApiError(422, "INVALID_DISTRICT", "District does not belong to the selected city");
  }

  const dailyLimit = settings.dailyPostLimit;
  const maxPending = settings.maxPendingPerUser;
  const dayStart = startOfUtcDay(new Date());

  const [postsToday, pendingCount] = await Promise.all([
    BotListingModel.countDocuments({
      authorTelegramId: telegramId,
      deletedAt: null,
      createdAt: { $gte: dayStart },
    }),
    BotListingModel.countDocuments({
      authorTelegramId: telegramId,
      deletedAt: null,
      status: { $in: ["PENDING_REVIEW", "PUBLISHING"] },
    }),
  ]);

  const limited = listingLimitBlock(postsToday, pendingCount, dailyLimit, maxPending);
  if (limited) {
    throw new ApiError(limited.status, limited.code, limited.message);
  }

  const normalizedDraft: ListingDraft = { ...draft, city, district, contactPhone: phone };
  const contentHash = buildContentHash(normalizedDraft);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const duplicate = await BotListingModel.findOne({
    contentHash,
    deletedAt: null,
    createdAt: { $gte: sevenDaysAgo },
    status: { $nin: ["WITHDRAWN", "REJECTED"] },
  }).lean();

  if (duplicate) {
    throw new ApiError(409, "DUPLICATE", "A similar listing was submitted recently");
  }

  const code = await uniqueListingCode();
  const telegramUsername =
    draft.showUsername && draft.telegramUsername
      ? draft.telegramUsername.replace(/^@/, "")
      : draft.telegramUsername?.replace(/^@/, "");

  const listing = await BotListingModel.create({
    code,
    dealType: normalizedDraft.dealType,
    propertyType: normalizedDraft.propertyType,
    ownerType: normalizedDraft.ownerType,
    city: normalizedDraft.city,
    district: normalizedDraft.district,
    address: normalizedDraft.address.trim(),
    complex: normalizedDraft.complex?.trim(),
    details: normalizedDraft.details,
    price: normalizedDraft.price,
    deposit: normalizedDraft.deposit,
    description: normalizedDraft.description?.trim(),
    photos: normalizedDraft.photos,
    contactPhone: phone,
    whatsapp: normalizedDraft.whatsapp,
    telegramUsername,
    authorId: user._id,
    authorTelegramId: telegramId,
    source: "telegram",
    status: "PENDING_REVIEW",
    contentHash,
    channelMessageIds: [],
    createdAt: new Date(),
  });

  await UserModel.updateOne({ _id: user._id }, { $inc: { listingsCount: 1 } });

  return toTelegramListingDTO(listing);
}

/** Persist Telegram file_ids for web photos after the bot uploads them. */
export async function bindListingPhotoFileIds(id: string, fileIds: string[]) {
  const listing = await BotListingModel.findOne({ _id: id, deletedAt: null });
  if (!listing) {
    throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  }
  const next = fileIds.slice(0, 10);
  let changed = false;
  for (let index = 0; index < listing.photos.length && index < next.length; index += 1) {
    const fileId = next[index]?.trim();
    if (!fileId) continue;
    const current = listing.photos[index]?.tgFileId ?? "";
    if (current === fileId) continue;
    listing.photos[index]!.tgFileId = fileId;
    changed = true;
  }
  if (changed) {
    listing.markModified("photos");
    await listing.save();
  }
  return toTelegramListingDTO(listing);
}

export async function getBotListing(id: string) {
  const listing = await BotListingModel.findById(id);
  if (!listing) {
    throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  }
  return toTelegramListingDTO(listing);
}

export async function claimPublishListing(id: string, adminTelegramId: string) {
  const listing = await BotListingModel.findOneAndUpdate(
    { _id: id, status: "PENDING_REVIEW" },
    {
      $set: {
        status: "PUBLISHING",
        moderatedBy: adminTelegramId,
        moderatedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!listing) {
    const exists = await BotListingModel.exists({ _id: id });
    if (!exists) {
      throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
    }
    throw new ApiError(409, "INVALID_STATUS", "Listing is not pending review");
  }

  await writeAudit(adminTelegramId, "CLAIM_PUBLISH", listing._id);
  return toTelegramListingDTO(listing);
}

export async function markListingPublished(
  id: string,
  channelMessageIds: number[],
  adminTelegramId: string
) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + LISTING_TTL_DAYS * 24 * 60 * 60 * 1000);

  const listing = await BotListingModel.findOneAndUpdate(
    { _id: id, status: "PUBLISHING" },
    {
      $set: {
        status: "ACTIVE",
        channelMessageIds,
        publishedAt: now,
        expiresAt,
        moderatedBy: adminTelegramId,
        moderatedAt: now,
      },
    },
    { new: true }
  );

  if (!listing) {
    const exists = await BotListingModel.exists({ _id: id });
    if (!exists) {
      throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
    }
    throw new ApiError(409, "INVALID_STATUS", "Listing is not being published");
  }

  await writeAudit(adminTelegramId, "PUBLISHED", listing._id);
  return toTelegramListingDTO(listing);
}

export async function markListingPublishFailed(id: string) {
  const listing = await BotListingModel.findOneAndUpdate(
    { _id: id, status: "PUBLISHING" },
    {
      $set: {
        status: "PENDING_REVIEW",
        moderatedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!listing) {
    const exists = await BotListingModel.exists({ _id: id });
    if (!exists) {
      throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
    }
    throw new ApiError(409, "INVALID_STATUS", "Listing is not being published");
  }

  return toTelegramListingDTO(listing);
}

export async function rejectListing(
  id: string,
  reason: string,
  adminTelegramId: string
) {
  const listing = await BotListingModel.findOneAndUpdate(
    { _id: id, status: { $in: ["PENDING_REVIEW", "PUBLISHING"] } },
    {
      $set: {
        status: "REJECTED",
        rejectReason: reason.trim(),
        moderatedBy: adminTelegramId,
        moderatedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!listing) {
    const exists = await BotListingModel.exists({ _id: id });
    if (!exists) {
      throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
    }
    throw new ApiError(409, "INVALID_STATUS", "Listing cannot be rejected in its current status");
  }

  await writeAudit(adminTelegramId, "REJECT", listing._id);
  return toTelegramListingDTO(listing);
}

export async function withdrawListing(id: string, telegramId: number) {
  const listing = await BotListingModel.findById(id);
  if (!listing) {
    throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  }
  if (listing.authorTelegramId !== telegramId) {
    throw new ApiError(403, "FORBIDDEN", "You can only withdraw your own listings");
  }
  if (!["PENDING_REVIEW", "PUBLISHING", "ACTIVE"].includes(listing.status)) {
    throw new ApiError(409, "INVALID_STATUS", "Listing cannot be withdrawn");
  }

  listing.status = "WITHDRAWN";
  listing.moderatedAt = new Date();
  await listing.save();

  return toTelegramListingDTO(listing);
}