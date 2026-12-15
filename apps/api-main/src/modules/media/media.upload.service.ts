import { createHash, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";
import type { MediaRecord, MediaSource } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { env } from "../../config/env";
import { MediaModel, type MediaDocument } from "../../models/Media";
import { MediaReportModel } from "../../models/MediaReport";
import { BotListingModel } from "../../models/BotListing";
import { UserModel } from "../../models/User";
import {
  deleteObjects,
  headObject,
  isR2Configured,
  publicUrlForKey,
  putObject,
} from "../storage/r2-client";
import { recordPhotoUpload } from "../storage/r2-stats";
import { processListingImage } from "./pipeline";

function requireStorage(): void {
  if (!isR2Configured()) {
    throw new ApiError(503, "STORAGE_NOT_CONFIGURED", "Cloudflare R2 is not configured");
  }
}

function baseKeyFor(id: string): string {
  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `listings/${yyyy}/${mm}/${id}`;
}

function plainVariant(value: {
  key?: string;
  url?: string;
  width?: number;
  height?: number;
  bytes?: number;
}): MediaRecord["variants"]["thumb"] {
  // Never object-spread Mongoose subdocs — JSON would serialize internal `$__` fields
  // and drop `url`, so the web wizard got 201 with no usable preview.
  return {
    key: String(value.key ?? ""),
    url: String(value.url ?? ""),
    width: Number(value.width ?? 0),
    height: Number(value.height ?? 0),
    bytes: Number(value.bytes ?? 0),
  };
}

function requireVariants(doc: MediaDocument): MediaRecord["variants"] {
  const variants = doc.variants;
  if (!variants?.thumb || !variants.card || !variants.full) {
    throw new ApiError(500, "MEDIA_CORRUPT", "Media variants are missing");
  }
  const thumb = plainVariant(variants.thumb);
  const card = plainVariant(variants.card);
  const full = plainVariant(variants.full);
  if (!thumb.url || !card.url || !full.url) {
    throw new ApiError(500, "MEDIA_CORRUPT", "Media variant URLs are missing");
  }
  return { thumb, card, full };
}

function toRecord(doc: MediaDocument): MediaRecord {
  return {
    id: String(doc._id),
    ownerUserId: String(doc.ownerUserId),
    source: doc.source as MediaSource,
    listingId: doc.listingId ? String(doc.listingId) : null,
    status: doc.status as MediaRecord["status"],
    baseKey: doc.baseKey,
    variants: requireVariants(doc),
    blurDataUrl: doc.blurDataUrl,
    originalBytes: doc.originalBytes,
    mime: doc.mime,
    createdAt: doc.createdAt.toISOString(),
    ...(doc.attachedAt ? { attachedAt: doc.attachedAt.toISOString() } : {}),
  };
}

export function verifyInternalApiKey(header: string | null): boolean {
  const expected = env.INTERNAL_API_KEY;
  if (!expected || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function uploadMediaBytes(input: {
  ownerUserId: string;
  source: MediaSource;
  bytes: Uint8Array;
  listingId?: string | null;
}): Promise<MediaRecord> {
  requireStorage();
  if (!mongoose.isValidObjectId(input.ownerUserId)) {
    throw new ApiError(400, "INVALID_USER", "Invalid owner user id");
  }

  const processed = await processListingImage(input.bytes);
  const oid = new mongoose.Types.ObjectId();
  const id = String(oid);
  const baseKey = baseKeyFor(id);

  const variants = {} as MediaRecord["variants"];
  for (const item of processed.variants) {
    const key = `${baseKey}/${item.keySuffix}.webp`;
    await putObject({
      key,
      body: item.bytes,
      contentType: "image/webp",
    });
    variants[item.keySuffix] = {
      key,
      url: publicUrlForKey(key),
      width: item.width,
      height: item.height,
      bytes: item.bytes.byteLength,
    };
  }

  const doc = await MediaModel.create({
    _id: oid,
    ownerUserId: input.ownerUserId,
    source: input.source,
    listingId: input.listingId ?? null,
    status: input.listingId ? "attached" : "pending",
    baseKey,
    variants,
    blurDataUrl: processed.blurDataUrl,
    originalBytes: processed.originalBytes,
    mime: processed.mime,
    createdAt: new Date(),
    ...(input.listingId ? { attachedAt: new Date() } : {}),
  });

  recordPhotoUpload();
  return toRecord(doc);
}

export async function resolveOwnerFromTelegram(telegramUserId: number): Promise<string> {
  const user = await UserModel.findOne({ telegramId: telegramUserId }).select({ _id: 1 });
  if (!user) throw new ApiError(404, "USER_NOT_FOUND", "Telegram user is not registered");
  return String(user._id);
}

export async function attachMediaToListing(input: {
  listingId: string;
  ownerUserId: string;
  mediaIds: string[];
  tgMeta?: Array<{ tgFileId?: string; tgFileUniqueId?: string }>;
}): Promise<void> {
  requireStorage();
  const max = env.MEDIA_MAX_PER_LISTING;
  const ids = input.mediaIds.slice(0, max);
  if (!ids.length) throw new ApiError(422, "PHOTOS_REQUIRED", "At least one photo is required");

  const docs = await MediaModel.find({
    _id: { $in: ids },
    ownerUserId: input.ownerUserId,
    status: { $in: ["pending", "attached"] },
  });
  if (docs.length !== ids.length) {
    throw new ApiError(403, "MEDIA_FORBIDDEN", "One or more media items are invalid");
  }

  const byId = new Map(docs.map((d) => [String(d._id), d]));
  const photos = ids.map((id, index) => {
    const doc = byId.get(id)!;
    const variants = requireVariants(doc);
    const tg = input.tgMeta?.[index];
    return {
      mediaId: id,
      tgFileId: tg?.tgFileId ?? "",
      tgFileUniqueId: tg?.tgFileUniqueId || `media-${id}`,
      width: variants.full.width,
      height: variants.full.height,
      url: variants.full.url,
      thumbUrl: variants.thumb.url,
      cardUrl: variants.card.url,
      blurDataUrl: doc.blurDataUrl,
    };
  });

  const listing = await BotListingModel.findOneAndUpdate(
    { _id: input.listingId, authorId: input.ownerUserId, deletedAt: null },
    { $set: { photos } },
    { new: true },
  );
  if (!listing) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");

  await MediaModel.updateMany(
    { _id: { $in: ids } },
    {
      $set: {
        status: "attached",
        listingId: listing._id,
        attachedAt: new Date(),
      },
    },
  );
}

export async function deleteMediaObjects(doc: MediaDocument): Promise<void> {
  const variants = requireVariants(doc);
  const keys = [variants.thumb.key, variants.card.key, variants.full.key];
  await deleteObjects(keys);
  doc.status = "deleted";
  await doc.save();
}

export async function deleteListingMedia(listingId: string): Promise<number> {
  const docs = await MediaModel.find({ listingId, status: { $ne: "deleted" } });
  for (const doc of docs) {
    await deleteMediaObjects(doc);
  }
  return docs.length;
}

export async function cleanupOrphanMedia(): Promise<number> {
  if (!isR2Configured()) return 0;
  const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const orphans = await MediaModel.find({
    status: "pending",
    createdAt: { $lt: cutoff },
  }).limit(200);
  for (const doc of orphans) {
    await deleteMediaObjects(doc);
  }
  return orphans.length;
}

export async function reportBrokenMedia(input: {
  mediaId: string;
  listingId?: string;
  url?: string;
  ip: string;
}): Promise<void> {
  const ipHash = createHash("sha256").update(`${input.ip}|${env.JWT_SECRET}`).digest("hex").slice(0, 32);
  const existing = await MediaReportModel.findOne({ mediaId: input.mediaId, ipHash });
  if (existing) {
    const age = Date.now() - existing.lastSeenAt.getTime();
    if (age < 60 * 60 * 1000) return;
    existing.count += 1;
    existing.lastSeenAt = new Date();
    if (input.listingId) existing.listingId = input.listingId;
    if (input.url) existing.url = input.url;
    await existing.save();
    return;
  }
  await MediaReportModel.create({
    mediaId: input.mediaId,
    listingId: input.listingId,
    url: input.url,
    ipHash,
    count: 1,
    lastSeenAt: new Date(),
    createdAt: new Date(),
  });
}

export async function diagnoseMedia(query: string): Promise<{
  verdict: string;
  details: Record<string, unknown>;
}> {
  const q = query.trim();
  let media =
    mongoose.isValidObjectId(q) ? await MediaModel.findById(q) : null;

  if (!media && q.startsWith("http")) {
    media = await MediaModel.findOne({
      $or: [
        { "variants.full.url": q },
        { "variants.card.url": q },
        { "variants.thumb.url": q },
      ],
    });
  }

  let listing =
    mongoose.isValidObjectId(q) ? await BotListingModel.findById(q).select({ photos: 1, deletedAt: 1 }) : null;

  if (!media && listing) {
    const first = listing.photos?.[0];
    if (first && "mediaId" in first && first.mediaId) {
      media = await MediaModel.findById(String(first.mediaId));
    }
  }

  if (!media) {
    return {
      verdict: "No media or listing record found for that id/URL",
      details: { query: q },
    };
  }

  const variants = requireVariants(media);
  const heads = {
    thumb: await headObject(variants.thumb.key),
    card: await headObject(variants.card.key),
    full: await headObject(variants.full.key),
  };

  const missing = (Object.entries(heads) as Array<[string, typeof heads.thumb]>)
    .filter(([, v]) => !v)
    .map(([k]) => k);

  let publicCheck: { status: number; contentType: string | null } | null = null;
  try {
    const res = await fetch(variants.full.url, { method: "HEAD" });
    publicCheck = {
      status: res.status,
      contentType: res.headers.get("content-type"),
    };
  } catch (error) {
    publicCheck = { status: 0, contentType: null };
    void error;
  }

  const listingRef = await BotListingModel.findOne({
    "photos.mediaId": String(media._id),
    deletedAt: null,
  }).select({ _id: 1 });

  if (missing.length) {
    return {
      verdict: `Object missing in R2 (${missing.join(", ")})`,
      details: { mediaId: String(media._id), heads, publicCheck },
    };
  }
  if (!publicCheck || publicCheck.status === 403) {
    return {
      verdict: "Public URL returns 403 — check bucket public access / custom domain",
      details: { mediaId: String(media._id), publicCheck },
    };
  }
  if (!publicCheck.status || publicCheck.status >= 400) {
    return {
      verdict: `Public URL returns ${publicCheck.status}`,
      details: { mediaId: String(media._id), publicCheck },
    };
  }
  if (!listingRef && media.status === "attached") {
    return {
      verdict: "Media exists in R2 but listing no longer references it",
      details: { mediaId: String(media._id), status: media.status },
    };
  }
  return {
    verdict: "All good — if a user still cannot see the image, the problem is on their network/cache",
    details: {
      mediaId: String(media._id),
      listingId: listingRef ? String(listingRef._id) : null,
      publicCheck,
    },
  };
}

export { toRecord };
