import mongoose from "mongoose";
import { ApiError } from "../../lib/api-error";
import { BotListingModel, type BotListingDocument } from "../../models/BotListing";
import { FavoriteModel } from "../../models/Favorite";
import { ListingDraftModel } from "../../models/ListingDraft";

export type PublicListingCard = {
  id: string;
  dealType: string;
  propertyType: string;
  title: string;
  price: number;
  city: string;
  district: string;
  address: string;
  complex?: string;
  rooms?: number;
  area?: number;
  floor?: number;
  floorsTotal?: number;
  coverPhoto?: string;
  photoCount: number;
  furnished?: string;
  petsAllowed?: boolean;
  isNew: boolean;
  createdAt: string;
  publishedAt?: string;
};

export type PublicListingDetail = PublicListingCard & {
  description?: string;
  deposit?: number;
  contactPhoneMasked: string;
  details: Record<string, unknown>;
  photos: string[];
  status: string;
};

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "+*";
  return `+${digits.slice(0, 1)} ${digits.slice(1, 4)} ***-**-${digits.slice(-2)}`;
}

function detailsOf(listing: BotListingDocument): Record<string, unknown> {
  const raw = listing.details;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function titleOf(listing: BotListingDocument): string {
  const d = detailsOf(listing);
  const rooms = d.rooms ?? d.rooms_count;
  const area = d.area_total ?? d.house_area ?? d.room_area ?? d.land_area;
  const kind =
    listing.propertyType === "apartment"
      ? "квартира"
      : listing.propertyType === "house"
        ? "дом"
        : listing.propertyType === "room"
          ? "комната"
          : listing.propertyType === "land"
            ? "участок"
            : "объект";
  const deal = listing.dealType === "sale" ? "Продажа" : "Аренда";
  const roomPart = typeof rooms === "number" ? `${rooms}-комн. ` : "";
  const areaPart = typeof area === "number" ? `, ${area} м²` : "";
  return `${deal}: ${roomPart}${kind}${areaPart}`;
}

function publicPhotoUrl(listingId: string, index: number, raw?: string | null): string | undefined {
  if (typeof raw === "string" && raw) {
    if (raw.startsWith("data:")) return undefined;
    if (raw.startsWith("/api/v1/admin/media/listings/")) {
      return raw.replace("/api/v1/admin/media/listings/", "/api/v1/media/listings/");
    }
    if (raw.startsWith("/api/v1/media/listings/") || raw.startsWith("http://") || raw.startsWith("https://")) {
      return raw;
    }
  }
  return `/api/v1/media/listings/${listingId}/${index}`;
}

function coverOf(listing: BotListingDocument): string | undefined {
  const first = listing.photos?.[0];
  if (!first) return undefined;
  // Only expose a cover when a stored/public URL exists — never invent mock images.
  if (typeof first.url === "string" && first.url.length > 0) {
    return publicPhotoUrl(String(listing._id), 0, first.url);
  }
  return undefined;
}

function hasPublicPhoto(listing: BotListingDocument): boolean {
  return Boolean(coverOf(listing));
}

function isNewListing(listing: BotListingDocument): boolean {
  const ts = listing.publishedAt ?? listing.createdAt;
  if (!ts) return false;
  return Date.now() - new Date(ts).getTime() < 48 * 60 * 60 * 1000;
}

export function toPublicCard(listing: BotListingDocument): PublicListingCard {
  const d = detailsOf(listing);
  return {
    id: String(listing._id),
    dealType: listing.dealType,
    propertyType: listing.propertyType,
    title: titleOf(listing),
    price: listing.price,
    city: listing.city,
    district: listing.district,
    address: listing.address,
    ...(listing.complex ? { complex: listing.complex } : {}),
    ...(typeof d.rooms === "number" ? { rooms: d.rooms as number } : {}),
    ...(typeof d.area_total === "number" ? { area: d.area_total as number } : {}),
    ...(typeof d.floor === "number" ? { floor: d.floor as number } : {}),
    ...(typeof d.floors_total === "number" ? { floorsTotal: d.floors_total as number } : {}),
    ...(coverOf(listing) ? { coverPhoto: coverOf(listing) } : {}),
    photoCount: listing.photos?.length ?? 0,
    ...(typeof d.furnished === "string" ? { furnished: d.furnished as string } : {}),
    ...(typeof d.pets === "boolean" ? { petsAllowed: d.pets as boolean } : {}),
    isNew: isNewListing(listing),
    createdAt: (listing.createdAt ?? new Date()).toISOString(),
    ...(listing.publishedAt ? { publishedAt: listing.publishedAt.toISOString() } : {}),
  };
}

export function toPublicDetail(listing: BotListingDocument): PublicListingDetail {
  const id = String(listing._id);
  const photos = (listing.photos ?? [])
    .map((p, index) => (typeof p.url === "string" && p.url ? publicPhotoUrl(id, index, p.url) : undefined))
    .filter((url): url is string => Boolean(url));
  return {
    ...toPublicCard(listing),
    ...(listing.description ? { description: listing.description } : {}),
    ...(typeof listing.deposit === "number" ? { deposit: listing.deposit } : {}),
    contactPhoneMasked: maskPhone(listing.contactPhone),
    details: detailsOf(listing),
    photos,
    status: listing.status,
  };
}

export type ListingQuery = {
  dealType?: "rent" | "sale";
  city?: string | string[];
  district?: string | string[];
  rooms?: number[];
  priceMin?: number;
  priceMax?: number;
  furnished?: boolean;
  pets?: boolean;
  nearMetro?: boolean;
  isNew?: boolean;
  cursor?: string;
  limit?: number;
  sort?: "newest" | "price_asc" | "price_desc";
  authorId?: string;
  statuses?: string[];
};

function asArray(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function publicVisibilityFilter(): Record<string, unknown> {
  return {
    deletedAt: null,
    isDemo: { $ne: true },
    status: "ACTIVE",
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
    // Real public media only — Telegram file ids without uploaded bytes stay off the site.
    "photos.0.url": { $type: "string", $ne: "" },
  };
}

export async function queryListings(params: ListingQuery) {
  const limit = Math.min(Math.max(params.limit ?? 12, 1), 24);
  const filter: Record<string, unknown> = params.statuses?.length
    ? {
        deletedAt: null,
        isDemo: { $ne: true },
        status: { $in: params.statuses },
      }
    : publicVisibilityFilter();

  if (params.dealType) filter.dealType = params.dealType;
  const cities = asArray(params.city);
  if (cities.length) filter.city = { $in: cities };
  const districts = asArray(params.district);
  if (districts.length) filter.district = { $in: districts };
  if (params.priceMin != null || params.priceMax != null) {
    filter.price = {
      ...(params.priceMin != null ? { $gte: params.priceMin } : {}),
      ...(params.priceMax != null ? { $lte: params.priceMax } : {}),
    };
  }
  if (params.rooms?.length) {
    filter["details.rooms"] = { $in: params.rooms };
  }
  if (params.furnished) {
    filter["details.furnished"] = { $in: ["full", "partial", "yes"] };
  }
  if (params.pets) {
    filter["details.pets"] = true;
  }
  if (params.nearMetro) {
    filter["details.amenities"] = "near_metro";
  }
  if (params.isNew) {
    filter.publishedAt = { $gte: new Date(Date.now() - 48 * 60 * 60 * 1000) };
  }
  if (params.authorId && mongoose.isValidObjectId(params.authorId)) {
    filter.authorId = new mongoose.Types.ObjectId(params.authorId);
  }
  if (params.cursor && mongoose.isValidObjectId(params.cursor)) {
    filter._id = { $lt: new mongoose.Types.ObjectId(params.cursor) };
  }

  const sort: Record<string, 1 | -1> =
    params.sort === "price_asc"
      ? { price: 1, _id: -1 }
      : params.sort === "price_desc"
        ? { price: -1, _id: -1 }
        : { createdAt: -1, _id: -1 };

  const rows = await BotListingModel.find(filter)
    .sort(sort)
    .limit(limit + 1)
    .lean();
  const slice = rows.slice(0, limit) as unknown as BotListingDocument[];
  const next = rows.length > limit ? String(rows[limit - 1]!._id) : null;
  const total = await BotListingModel.countDocuments(
    params.cursor ? { ...filter, _id: undefined } : filter,
  );

  return {
    data: slice.map(toPublicCard),
    nextCursor: next,
    total,
  };
}

export async function countActiveListings(dealType?: "rent" | "sale") {
  return BotListingModel.countDocuments({
    ...publicVisibilityFilter(),
    ...(dealType ? { dealType } : {}),
  });
}

/** One aggregation instead of N per-city list queries (home / filters). */
export async function cityListingStats(dealType?: "rent" | "sale") {
  const rows = await BotListingModel.aggregate<{ _id: string; listingCount: number }>([
    {
      $match: {
        ...publicVisibilityFilter(),
        ...(dealType ? { dealType } : {}),
      },
    },
    { $group: { _id: "$city", listingCount: { $sum: 1 } } },
    { $sort: { listingCount: -1 } },
  ]);
  return rows
    .filter((row) => typeof row._id === "string" && row._id.length > 0)
    .map((row) => ({
      city: row._id,
      listingCount: row.listingCount,
    }));
}

export async function districtListingStats(opts: {
  dealType?: "rent" | "sale";
  cities?: string[];
}) {
  const cities = (opts.cities ?? []).filter((city) => city.length > 0).slice(0, 16);
  const rows = await BotListingModel.aggregate<{ _id: string; listingCount: number }>([
    {
      $match: {
        ...publicVisibilityFilter(),
        ...(opts.dealType ? { dealType: opts.dealType } : {}),
        ...(cities.length ? { city: { $in: cities } } : {}),
      },
    },
    { $group: { _id: "$district", listingCount: { $sum: 1 } } },
    { $sort: { listingCount: -1 } },
  ]);
  return rows
    .filter((row) => typeof row._id === "string" && row._id.length > 0)
    .map((row) => ({
      district: row._id,
      listingCount: row.listingCount,
    }));
}

export async function getPublicListing(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, "INVALID_ID", "Invalid listing id");
  }
  const listing = await BotListingModel.findOne({
    _id: id,
    ...publicVisibilityFilter(),
  });
  if (!listing || !hasPublicPhoto(listing)) {
    throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  }
  return toPublicDetail(listing);
}

export async function getMineListings(userId: string) {
  const rows = await BotListingModel.find({
    authorId: userId,
    deletedAt: null,
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return (rows as unknown as BotListingDocument[]).map((row) => ({
    ...toPublicCard(row),
    status: row.status,
    rejectReason: row.rejectReason ?? undefined,
  }));
}

export async function withdrawListing(userId: string, listingId: string) {
  const listing = await BotListingModel.findOne({ _id: listingId, authorId: userId });
  if (!listing) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  if (listing.status === "WITHDRAWN") return { ok: true };
  listing.status = "WITHDRAWN";
  await listing.save();
  return { ok: true };
}

export async function deleteListing(userId: string, listingId: string) {
  const listing = await BotListingModel.findOne({ _id: listingId, authorId: userId });
  if (!listing) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  listing.deletedAt = new Date();
  listing.status = "WITHDRAWN";
  await listing.save();
  return { ok: true };
}

export async function saveDraft(userId: string, data: Record<string, unknown>, step?: string) {
  const doc = await ListingDraftModel.findOneAndUpdate(
    { userId },
    {
      $set: {
        data,
        step,
        updatedAt: new Date(),
      },
      $setOnInsert: {
        userId: new mongoose.Types.ObjectId(userId),
        createdAt: new Date(),
      },
    },
    { upsert: true, new: true },
  );
  return { id: String(doc._id), data: doc.data, step: doc.step, updatedAt: doc.updatedAt.toISOString() };
}

export async function getDraft(userId: string) {
  const doc = await ListingDraftModel.findOne({ userId }).lean();
  if (!doc) return null;
  return {
    id: String(doc._id),
    data: doc.data as Record<string, unknown>,
    step: doc.step ?? undefined,
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function clearDraft(userId: string) {
  await ListingDraftModel.deleteOne({ userId });
  return { ok: true };
}

export async function listFavoriteListings(userId: string) {
  const favs = await FavoriteModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean();
  const ids = favs.map((f) => f.listingId);
  if (!ids.length) return [];
  const rows = await BotListingModel.find({
    _id: { $in: ids },
    ...publicVisibilityFilter(),
  }).lean();
  const map = new Map(rows.map((r) => [String(r._id), r as unknown as BotListingDocument]));
  return ids
    .map((id) => map.get(String(id)))
    .filter((row): row is BotListingDocument => Boolean(row && hasPublicPhoto(row)))
    .map((row) => toPublicCard(row));
}
