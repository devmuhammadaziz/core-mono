import { ApiError } from "../../lib/api-error";
import { BotListingModel } from "../../models/BotListing";

function assertIdIndex(id: string, index: number): void {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Listing id is invalid");
  }
  if (!Number.isInteger(index) || index < 0 || index > 11) {
    throw new ApiError(422, "PHOTO_INDEX", "Photo index is invalid");
  }
}

export async function assertPublicListingPhoto(id: string, index: number): Promise<void> {
  assertIdIndex(id, index);
  const listing = await BotListingModel.findOne({
    _id: id,
    deletedAt: null,
    isDemo: { $ne: true },
    status: "ACTIVE",
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  })
    .select({ photos: 1 })
    .lean();
  if (!listing) {
    throw new ApiError(404, "NOT_FOUND", "Photo not found");
  }
  if (!listing.photos?.[index]) {
    throw new ApiError(404, "NOT_FOUND", "Photo not found");
  }
}

/** Bot/service can fetch photos for moderation and channel publish before ACTIVE. */
export async function assertServiceListingPhoto(id: string, index: number): Promise<void> {
  assertIdIndex(id, index);
  const listing = await BotListingModel.findOne({ _id: id, deletedAt: null })
    .select({ photos: 1 })
    .lean();
  if (!listing?.photos?.[index]) {
    throw new ApiError(404, "NOT_FOUND", "Photo not found");
  }
}

/** Owner can preview own covers while pending/rejected (dashboard). */
export async function assertOwnerListingPhoto(
  id: string,
  index: number,
  authorId: string,
): Promise<void> {
  assertIdIndex(id, index);
  if (!/^[a-fA-F0-9]{24}$/.test(authorId)) {
    throw new ApiError(404, "NOT_FOUND", "Photo not found");
  }
  const listing = await BotListingModel.findOne({
    _id: id,
    authorId,
    deletedAt: null,
  })
    .select({ photos: 1 })
    .lean();
  if (!listing?.photos?.[index]) {
    throw new ApiError(404, "NOT_FOUND", "Photo not found");
  }
}
