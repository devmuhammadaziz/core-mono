import { createHash, randomBytes } from "node:crypto";
import type { CityId, District } from "@core/shared-types";
import { isValidCityDistrict } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { normalizePhone } from "../../lib/phone";
import { BotListingModel } from "../../models/BotListing";
import type { UserDocument } from "../../models/User";
import { ListingDraftModel } from "../../models/ListingDraft";
import { MediaModel } from "../../models/Media";
import { getAppSettings } from "../settings/settings.service";
import { listingLimitBlock, postingBlockReason } from "../settings/settings.rules";
import { isR2Configured } from "../storage/r2-client";
import { toPublicCard } from "./listings.service";

function generateListingCode(): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const bytes = randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[bytes[i]! % alphabet.length];
  }
  return `AD-${suffix}`;
}

async function uniqueListingCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateListingCode();
    const exists = await BotListingModel.exists({ code });
    if (!exists) return code;
  }
  throw new ApiError(500, "CODE_GENERATION_FAILED", "Could not generate listing code");
}

export async function createWebListing(
  user: UserDocument,
  body: {
    dealType: "rent" | "sale";
    propertyType: string;
    ownerType: string;
    city: string;
    district: string;
    address: string;
    complex?: string;
    price: number;
    deposit?: number;
    description?: string;
    contactPhone: string;
    whatsapp?: boolean;
    details?: Record<string, unknown>;
    photos: Array<{
      mediaId?: string;
      url?: string;
      tgFileId?: string;
      tgFileUniqueId?: string;
      width?: number;
      height?: number;
    }>;
    mediaIds?: string[];
  },
) {
  if (user.isBlocked) {
    throw new ApiError(403, "USER_BLOCKED", "Account is blocked");
  }
  if (!isR2Configured()) {
    throw new ApiError(503, "STORAGE_NOT_CONFIGURED", "Cloudflare R2 is not configured");
  }

  const settings = await getAppSettings();
  const blocked = postingBlockReason({
    maintenanceMode: settings.maintenanceMode,
    maintenanceMessage: settings.maintenanceMessage,
    listingsOpen: settings.listingsOpen,
  });
  if (blocked) {
    throw new ApiError(blocked.status, blocked.code, blocked.message);
  }

  const phone = normalizePhone(body.contactPhone);
  if (!phone) {
    throw new ApiError(422, "INVALID_PHONE", "Invalid contact phone");
  }

  const city = body.city as CityId;
  const district = body.district as District;
  if (!isValidCityDistrict(city, district)) {
    throw new ApiError(422, "INVALID_DISTRICT", "District does not belong to the selected city");
  }

  const mediaIds = (body.mediaIds?.length
    ? body.mediaIds
    : body.photos.map((p) => p.mediaId).filter((id): id is string => Boolean(id))
  ).slice(0, 10);

  if (!mediaIds.length) {
    throw new ApiError(422, "PHOTOS_REQUIRED", "Upload photos first, then create the listing");
  }

  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const [postsToday, pendingCount] = await Promise.all([
    BotListingModel.countDocuments({
      authorId: user._id,
      deletedAt: null,
      createdAt: { $gte: dayStart },
    }),
    BotListingModel.countDocuments({
      authorId: user._id,
      deletedAt: null,
      status: { $in: ["PENDING_REVIEW", "PUBLISHING"] },
    }),
  ]);
  const limitHit = listingLimitBlock(
    postsToday,
    pendingCount,
    settings.dailyPostLimit,
    settings.maxPendingPerUser,
  );
  if (limitHit) {
    throw new ApiError(limitHit.status, limitHit.code, limitHit.message);
  }

  const mediaDocs = await MediaModel.find({
    _id: { $in: mediaIds },
    ownerUserId: user._id,
    status: { $in: ["pending", "attached"] },
  });
  if (mediaDocs.length !== mediaIds.length) {
    throw new ApiError(403, "MEDIA_FORBIDDEN", "One or more media items are invalid");
  }
  const byId = new Map(mediaDocs.map((doc) => [String(doc._id), doc]));

  const contentHash = createHash("sha256")
    .update(`${phone}|${city}|${body.address}|${body.price}|${body.dealType}|web`)
    .digest("hex");

  const photos = mediaIds.map((id, index) => {
    const doc = byId.get(id)!;
    const variants = doc.variants;
    if (!variants?.thumb || !variants.card || !variants.full) {
      throw new ApiError(500, "MEDIA_CORRUPT", "Media variants are missing");
    }
    const meta = body.photos.find((p) => p.mediaId === id);
    return {
      mediaId: id,
      tgFileId: meta?.tgFileId ?? "",
      tgFileUniqueId: meta?.tgFileUniqueId || `media-${id}-${index}`,
      width: variants.full.width,
      height: variants.full.height,
      url: variants.full.url,
      thumbUrl: variants.thumb.url,
      cardUrl: variants.card.url,
      blurDataUrl: doc.blurDataUrl,
    };
  });

  const listing = await BotListingModel.create({
    code: await uniqueListingCode(),
    dealType: body.dealType,
    propertyType: body.propertyType,
    ownerType: body.ownerType,
    city,
    district,
    address: body.address.trim(),
    complex: body.complex?.trim(),
    details: body.details ?? {},
    price: body.price,
    deposit: body.deposit,
    description: body.description?.trim(),
    photos,
    contactPhone: phone,
    whatsapp: Boolean(body.whatsapp),
    telegramUsername: user.username,
    authorId: user._id,
    ...(typeof user.telegramId === "number" ? { authorTelegramId: user.telegramId } : {}),
    source: "web",
    status: "PENDING_REVIEW",
    contentHash,
    createdAt: new Date(),
  });

  await MediaModel.updateMany(
    { _id: { $in: mediaIds } },
    {
      $set: {
        status: "attached",
        listingId: listing._id,
        attachedAt: new Date(),
      },
    },
  );

  await ListingDraftModel.deleteOne({ userId: user._id });

  try {
    const { enqueueJob } = await import("../jobs/jobs.service");
    await enqueueJob("moderation_package", { listingId: String(listing._id) });
  } catch {
    // Listing is created; bot will retry moderation via queue if needed
  }

  return {
    ...toPublicCard(listing),
    status: listing.status,
  };
}
