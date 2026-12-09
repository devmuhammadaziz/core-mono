import { createHash, randomBytes } from "node:crypto";
import type { CityId, District, ListingDraft } from "@core/shared-types";
import { isValidCityDistrict } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { normalizeKzPhone } from "../../lib/phone";
import { AuditLogModel } from "../../models/AuditLog";
import { BotListingModel, type BotListingDocument } from "../../models/BotListing";
import { UserModel } from "../../models/User";
import { toTelegramListingDTO } from "./bot.mappers";
import { requireTelegramAuthor } from "./bot.users.service";

const LISTING_TTL_DAYS = 30;

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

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
  listingId: BotListingDocument["_id"]
): Promise<void> {
  await AuditLogModel.create({
    adminTelegramId,
    action,
    listingId,
    at: new Date(),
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

  const phone = normalizeKzPhone(draft.contactPhone);
  if (!phone) {
    throw new ApiError(422, "INVALID_PHONE", "Contact phone must be a valid E.164 number");
  }

  const city = (draft.city || "astana") as CityId;
  const district = draft.district as District;
  if (!isValidCityDistrict(city, district)) {
    throw new ApiError(422, "INVALID_DISTRICT", "District does not belong to the selected city");
  }

  const dailyLimit = envInt("DAILY_POST_LIMIT", 5);
  const maxPending = envInt("MAX_PENDING_PER_USER", 3);
  const dayStart = startOfUtcDay(new Date());

  const [postsToday, pendingCount] = await Promise.all([
    BotListingModel.countDocuments({
      authorTelegramId: telegramId,
      createdAt: { $gte: dayStart },
    }),
    BotListingModel.countDocuments({
      authorTelegramId: telegramId,
      status: { $in: ["PENDING_REVIEW", "PUBLISHING"] },
    }),
  ]);

  if (postsToday >= dailyLimit) {
    throw new ApiError(429, "DAILY_LIMIT", "Daily listing limit reached");
  }
  if (pendingCount >= maxPending) {
    throw new ApiError(409, "TOO_MANY_PENDING", "Too many listings pending review");
  }

  const normalizedDraft: ListingDraft = { ...draft, city, district, contactPhone: phone };
  const contentHash = buildContentHash(normalizedDraft);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const duplicate = await BotListingModel.findOne({
    contentHash,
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