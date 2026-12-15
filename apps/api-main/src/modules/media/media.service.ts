import { ApiError } from "../../lib/api-error";
import { env } from "../../config/env";
import { BotListingModel } from "../../models/BotListing";
import { isR2Configured } from "../storage/r2-client";
import { uploadMediaBytes } from "./media.upload.service";

function parseIndex(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 11) {
    throw new ApiError(422, "PHOTO_INDEX", "Photo index is invalid");
  }
  return value;
}

/** Bot mirror path: upload bytes to R2 and patch listing.photos[index]. */
export async function storeListingPhoto(
  id: string,
  indexRaw: number,
  file: Blob,
): Promise<{ index: number; url: string; contentType: string; mediaId: string }> {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Listing id is invalid");
  }
  if (!isR2Configured()) {
    throw new ApiError(503, "STORAGE_NOT_CONFIGURED", "Cloudflare R2 is not configured");
  }
  const index = parseIndex(indexRaw);
  const maxBytes = env.MEDIA_MAX_FILE_MB * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    throw new ApiError(413, "FILE_TOO_LARGE", `Image must be at most ${env.MEDIA_MAX_FILE_MB}MB`);
  }

  const listing = await BotListingModel.findOne({ _id: id, deletedAt: null }).select({
    photos: 1,
    authorId: 1,
  });
  if (!listing) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  if (index >= listing.photos.length) {
    throw new ApiError(422, "PHOTO_INDEX", "Photo index is outside the listing");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const record = await uploadMediaBytes({
    ownerUserId: String(listing.authorId),
    source: "telegram",
    bytes,
    listingId: id,
  });

  const current = listing.photos[index]!;
  await BotListingModel.updateOne(
    { _id: id, deletedAt: null },
    {
      $set: {
        [`photos.${index}.mediaId`]: record.id,
        [`photos.${index}.url`]: record.variants.full.url,
        [`photos.${index}.thumbUrl`]: record.variants.thumb.url,
        [`photos.${index}.cardUrl`]: record.variants.card.url,
        [`photos.${index}.blurDataUrl`]: record.blurDataUrl,
        [`photos.${index}.width`]: record.variants.full.width,
        [`photos.${index}.height`]: record.variants.full.height,
        [`photos.${index}.tgFileId`]: current.tgFileId ?? "",
        [`photos.${index}.tgFileUniqueId`]: current.tgFileUniqueId || `media-${record.id}`,
      },
    },
  );

  return {
    index,
    url: record.variants.full.url,
    contentType: "image/webp",
    mediaId: record.id,
  };
}

/** Legacy local open removed — clients use R2 public URLs. */
export async function openListingPhoto(_id: string, _indexRaw: number): Promise<Response> {
  throw new ApiError(410, "MEDIA_MOVED", "Photos are served from Cloudflare R2 public URLs");
}
