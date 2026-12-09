import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "../../lib/api-error";
import { env } from "../../config/env";
import { BotListingModel } from "../../models/BotListing";
import { sanitizeImage, type ImageExt } from "./image-bytes";
import { safeListingFile } from "./media.paths";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const EXTS: readonly ImageExt[] = ["jpg", "png", "webp"];

const CONTENT_TYPE: Record<ImageExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function parseIndex(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 11) {
    throw new ApiError(422, "PHOTO_INDEX", "Photo index is invalid");
  }
  return value;
}

export async function storeListingPhoto(
  id: string,
  indexRaw: number,
  file: Blob,
): Promise<{ index: number; url: string; contentType: string }> {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Listing id is invalid");
  }
  const index = parseIndex(indexRaw);
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new ApiError(422, "INVALID_IMAGE", "Image must be a jpeg, png, or webp up to 8MB");
  }
  const listing = await BotListingModel.findOne({ _id: id, deletedAt: null }).select({ photos: 1 });
  if (!listing) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  if (index >= listing.photos.length) {
    throw new ApiError(422, "PHOTO_INDEX", "Photo index is outside the listing");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const cleaned = sanitizeImage(bytes);
  if (!cleaned) {
    throw new ApiError(422, "INVALID_IMAGE", "Image must be a jpeg, png, or webp up to 8MB");
  }
  const target = safeListingFile(env.STORAGE_DIR, id, index, cleaned.ext);
  if (!target) throw new ApiError(400, "INVALID_PATH", "Photo path is invalid");
  await mkdir(path.dirname(target), { recursive: true });
  await Bun.write(target, cleaned.bytes);
  for (const ext of EXTS) {
    if (ext === cleaned.ext) continue;
    const other = safeListingFile(env.STORAGE_DIR, id, index, ext);
    if (other) await unlink(other).catch(() => undefined);
  }

  const url = `/api/v1/admin/media/listings/${id}/${index}`;
  const updated = await BotListingModel.updateOne(
    { _id: id, deletedAt: null },
    { $set: { [`photos.${index}.url`]: url } },
  );
  if (updated.matchedCount === 0) {
    await unlink(target).catch(() => undefined);
    throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  }
  return { index, url, contentType: cleaned.contentType };
}

export async function openListingPhoto(id: string, indexRaw: number): Promise<Response> {
  const index = parseIndex(indexRaw);
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Listing id is invalid");
  }
  for (const ext of EXTS) {
    const filePath = safeListingFile(env.STORAGE_DIR, id, index, ext);
    if (!filePath) continue;
    const file = Bun.file(filePath);
    if (!(await file.exists())) continue;
    return new Response(file, {
      headers: {
        "content-type": CONTENT_TYPE[ext],
        "x-content-type-options": "nosniff",
        "cache-control": "private, max-age=60",
        "content-disposition": `inline; filename="listing-${index}.${ext}"`,
      },
    });
  }
  throw new ApiError(404, "NOT_FOUND", "Photo not found");
}
