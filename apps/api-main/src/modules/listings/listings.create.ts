import { createHash, randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { CityId, District } from "@core/shared-types";
import { isValidCityDistrict } from "@core/shared-types";
import { env } from "../../config/env";
import { ApiError } from "../../lib/api-error";
import { normalizePhone } from "../../lib/phone";
import { BotListingModel } from "../../models/BotListing";
import type { UserDocument } from "../../models/User";
import { ListingDraftModel } from "../../models/ListingDraft";
import { sanitizeImage } from "../media/image-bytes";
import { safeListingFile } from "../media/media.paths";
import { getAppSettings } from "../settings/settings.service";
import { listingLimitBlock, postingBlockReason } from "../settings/settings.rules";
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

function decodeDataUrl(url: string): Uint8Array | null {
  const match = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(url.trim());
  if (!match?.[1]) return null;
  try {
    return Uint8Array.from(Buffer.from(match[1].replace(/\s/g, ""), "base64"));
  } catch {
    return null;
  }
}

async function persistPhotoBytes(
  listingId: string,
  index: number,
  bytes: Uint8Array,
): Promise<string> {
  const cleaned = sanitizeImage(bytes);
  if (!cleaned) {
    throw new ApiError(422, "INVALID_IMAGE", "Image must be a jpeg, png, or webp up to 8MB");
  }
  const target = safeListingFile(env.STORAGE_DIR, listingId, index, cleaned.ext);
  if (!target) throw new ApiError(400, "INVALID_PATH", "Photo path is invalid");
  await mkdir(path.dirname(target), { recursive: true });
  await Bun.write(target, cleaned.bytes);
  return `/api/v1/media/listings/${listingId}/${index}`;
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
      url?: string;
      tgFileId?: string;
      tgFileUniqueId?: string;
      width?: number;
      height?: number;
    }>;
  },
) {
  if (user.isBlocked) {
    throw new ApiError(403, "USER_BLOCKED", "Account is blocked");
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

  if (!body.photos.length) {
    throw new ApiError(422, "PHOTOS_REQUIRED", "At least one photo is required");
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

  const contentHash = createHash("sha256")
    .update(`${phone}|${city}|${body.address}|${body.price}|${body.dealType}|web`)
    .digest("hex");

  const photoInputs = body.photos.slice(0, 10);
  const placeholderPhotos = photoInputs.map((p, index) => {
    const realTg =
      typeof p.tgFileId === "string" &&
      p.tgFileId.length > 0 &&
      !p.tgFileId.startsWith("web:") &&
      !p.tgFileId.startsWith("url:");
    return {
      tgFileId: realTg ? p.tgFileId! : "",
      tgFileUniqueId: p.tgFileUniqueId || `web-${contentHash.slice(0, 12)}-${index}`,
      width: p.width,
      height: p.height,
      url: typeof p.url === "string" && !p.url.startsWith("data:") ? p.url : undefined,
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
    photos: placeholderPhotos,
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

  const listingId = String(listing._id);
  const storedPhotos = [];
  for (let index = 0; index < photoInputs.length; index += 1) {
    const input = photoInputs[index]!;
    const existing = placeholderPhotos[index]!;
    let url = existing.url;
    if ((!url || url.length === 0) && typeof input.url === "string" && input.url.startsWith("data:")) {
      const raw = decodeDataUrl(input.url);
      if (!raw) {
        await BotListingModel.deleteOne({ _id: listing._id });
        throw new ApiError(422, "INVALID_IMAGE", "Image must be a jpeg, png, or webp up to 8MB");
      }
      url = await persistPhotoBytes(listingId, index, raw);
    } else if (typeof input.url === "string" && input.url.startsWith("data:")) {
      const raw = decodeDataUrl(input.url);
      if (!raw) {
        await BotListingModel.deleteOne({ _id: listing._id });
        throw new ApiError(422, "INVALID_IMAGE", "Image must be a jpeg, png, or webp up to 8MB");
      }
      url = await persistPhotoBytes(listingId, index, raw);
    } else if (!url) {
      await BotListingModel.deleteOne({ _id: listing._id });
      throw new ApiError(422, "PHOTOS_REQUIRED", "Each photo needs a valid image");
    }
    storedPhotos.push({
      tgFileId: existing.tgFileId,
      tgFileUniqueId: existing.tgFileUniqueId,
      width: existing.width,
      height: existing.height,
      url,
    });
  }

  listing.photos = storedPhotos;
  await listing.save();

  await ListingDraftModel.deleteOne({ userId: user._id });

  try {
    const { enqueueJob } = await import("../jobs/jobs.service");
    await enqueueJob("moderation_package", { listingId });
  } catch {
    // Listing is created; bot will retry moderation via queue if needed
  }

  return {
    ...toPublicCard(listing),
    status: listing.status,
  };
}
