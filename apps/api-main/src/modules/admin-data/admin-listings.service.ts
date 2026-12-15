import type {
  AdminBulkResult,
  AdminListingCounts,
  AdminListingDetailDTO,
  AdminListingListItem,
  AdminListingPage,
  BotCity,
  BotListingStatus,
} from "@core/shared-types";
import { CITIES } from "@core/shared-types";
import { Types } from "mongoose";
import { ApiError } from "../../lib/api-error";
import { writeAuditLog } from "../../lib/audit";
import { toCsv } from "../../lib/csv";
import { decodeDateCursor, encodeDateCursor } from "../../lib/cursor";
import { maskPhone } from "../../lib/phone-mask";
import { normalizePhone } from "../../lib/phone";
import type { RequestMeta } from "../../lib/request-meta";
import { escapeRegex, plainSearch, publicText } from "../../lib/search-text";
import { BotListingModel, type BotListingDocument } from "../../models/BotListing";
import { UserModel } from "../../models/User";
import { enqueueJob } from "../jobs/jobs.service";

const STATUSES: readonly BotListingStatus[] = [
  "PENDING_REVIEW",
  "PUBLISHING",
  "ACTIVE",
  "REJECTED",
  "WITHDRAWN",
  "EXPIRED",
];

const EXPORT_LIMIT = 5000;

type Actor = { id: string; username: string };
type ListingAction = "approve" | "reject" | "withdraw" | "delete";

export type ListingQuery = {
  status?: string;
  city?: string;
  district?: string;
  q?: string;
  cursor?: string;
  limit: number;
  includeDeleted: boolean;
};

function iso(value: Date | undefined | null): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function masked(phone: string): string {
  return maskPhone(phone);
}

export function toListingItem(listing: BotListingDocument): AdminListingListItem {
  const item: AdminListingListItem = {
    id: String(listing._id),
    code: listing.code,
    status: listing.status,
    dealType: listing.dealType,
    propertyType: listing.propertyType,
    city: (listing.city ?? "astana") as BotCity,
    district: listing.district,
    address: listing.address,
    price: listing.price,
    contactPhoneMasked: masked(listing.contactPhone),
    ...(typeof listing.authorTelegramId === "number"
      ? { authorTelegramId: listing.authorTelegramId }
      : {}),
    createdAt: iso(listing.createdAt) ?? new Date().toISOString(),
  };
  const publishedAt = iso(listing.publishedAt);
  const deletedAt = iso(listing.deletedAt);
  if (publishedAt) item.publishedAt = publishedAt;
  if (deletedAt) item.deletedAt = deletedAt;
  return item;
}

function parseId(id: string): Types.ObjectId {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Listing id is invalid");
  }
  return new Types.ObjectId(id);
}

function assertStatus(value: string | undefined): BotListingStatus | undefined {
  if (!value) return undefined;
  if (!(STATUSES as readonly string[]).includes(value)) {
    throw new ApiError(400, "INVALID_STATUS", "Status filter is invalid");
  }
  return value as BotListingStatus;
}

function assertCity(value: string | undefined): BotCity | undefined {
  if (!value) return undefined;
  if (!(CITIES as readonly string[]).includes(value)) {
    throw new ApiError(400, "INVALID_CITY", "City filter is invalid");
  }
  return value as BotCity;
}

function assertDistrict(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!/^[a-z0-9_]{1,32}$/.test(trimmed)) {
    throw new ApiError(400, "INVALID_DISTRICT", "District filter is invalid");
  }
  return trimmed;
}

function buildFilter(input: Omit<ListingQuery, "limit" | "cursor">, cursor?: { at: Date; id: Types.ObjectId }) {
  const filter: Record<string, unknown> = {};
  if (!input.includeDeleted) filter.deletedAt = null;
  const status = assertStatus(input.status);
  const city = assertCity(input.city);
  const district = assertDistrict(input.district);
  if (status) filter.status = status;
  if (city) filter.city = city;
  if (district) filter.district = district;

  const and: Record<string, unknown>[] = [];
  const q = plainSearch(input.q, 80);
  if (q) {
    const or: Record<string, unknown>[] = [
      { code: new RegExp(escapeRegex(q), "i") },
      { address: new RegExp(escapeRegex(q), "i") },
      { complex: new RegExp(escapeRegex(q), "i") },
    ];
    const phone = normalizePhone(q);
    if (phone) or.push({ contactPhone: phone });
    and.push({ $or: or });
  }
  if (cursor) {
    and.push({
      $or: [{ createdAt: { $lt: cursor.at } }, { createdAt: cursor.at, _id: { $lt: cursor.id } }],
    });
  }
  if (and.length > 0) filter.$and = and;
  return filter;
}

export async function listingStatusCounts(): Promise<AdminListingCounts> {
  const counts: AdminListingCounts = {
    PENDING_REVIEW: 0,
    PUBLISHING: 0,
    ACTIVE: 0,
    REJECTED: 0,
    WITHDRAWN: 0,
    EXPIRED: 0,
    deleted: 0,
  };
  const rows: unknown = await BotListingModel.aggregate([
    {
      $group: {
        _id: {
          status: "$status",
          deleted: { $cond: [{ $ifNull: ["$deletedAt", false] }, 1, 0] },
        },
        n: { $sum: 1 },
      },
    },
  ]);
  if (!Array.isArray(rows)) return counts;
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const id = (row as { _id?: { status?: unknown; deleted?: unknown } })._id;
    const n = (row as { n?: unknown }).n;
    if (typeof n !== "number" || !id) continue;
    if (id.deleted === 1) {
      counts.deleted += n;
      continue;
    }
    if (typeof id.status === "string" && id.status in counts && id.status !== "deleted") {
      counts[id.status as Exclude<keyof AdminListingCounts, "deleted">] = n;
    }
  }
  return counts;
}

export async function listAdminListings(input: ListingQuery): Promise<AdminListingPage> {
  const limit = Math.min(24, Math.max(1, Math.floor(input.limit)));
  const cursor = decodeDateCursor(input.cursor);
  const filter = buildFilter(input, cursor);
  const [docs, counts] = await Promise.all([
    BotListingModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1),
    listingStatusCounts(),
  ]);
  const page = docs.slice(0, limit);
  const last = page.at(-1);
  const nextCursor =
    docs.length > limit && last?.createdAt ? encodeDateCursor(last.createdAt, last._id) : undefined;
  const data = page.map(toListingItem);
  return nextCursor ? { data, nextCursor, counts } : { data, counts };
}

export async function getAdminListing(id: string): Promise<AdminListingDetailDTO> {
  const listing = await BotListingModel.findById(parseId(id));
  if (!listing) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  const author = await UserModel.findById(listing.authorId).select({ name: 1, isBlocked: 1 }).lean();
  const item = toListingItem(listing);
  const detail: AdminListingDetailDTO = {
    ...item,
    ownerType: listing.ownerType,
    photoCount: listing.photos.length,
    photoUrls: listing.photos
      .map((photo) => {
        const card = typeof photo.cardUrl === "string" ? photo.cardUrl : "";
        const full = typeof photo.url === "string" ? photo.url : "";
        return card || full;
      })
      .filter((url) => url.startsWith("http://") || url.startsWith("https://")),
    authorId: String(listing.authorId),
    authorName: author?.name ?? "Unknown",
    authorBlocked: author?.isBlocked ?? false,
    channelMessageIds: [...listing.channelMessageIds],
  };
  if (listing.description) detail.description = listing.description;
  if (listing.deposit !== undefined && listing.deposit !== null) detail.deposit = listing.deposit;
  if (listing.rejectReason) detail.rejectReason = listing.rejectReason;
  const expiresAt = iso(listing.expiresAt);
  const moderatedAt = iso(listing.moderatedAt);
  if (expiresAt) detail.expiresAt = expiresAt;
  if (listing.moderatedBy) detail.moderatedBy = listing.moderatedBy;
  if (moderatedAt) detail.moderatedAt = moderatedAt;
  return detail;
}

async function audit(
  actor: Actor,
  meta: RequestMeta,
  action: string,
  listing: BotListingDocument,
  extra?: Record<string, string | number | boolean>,
): Promise<void> {
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action,
    targetType: "listing",
    targetId: String(listing._id),
    listingId: listing._id,
    meta: extra,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
}

async function load(id: string): Promise<BotListingDocument> {
  const listing = await BotListingModel.findById(parseId(id));
  if (!listing) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  return listing;
}

export async function approveAdminListing(
  id: string,
  actor: Actor,
  meta: RequestMeta,
): Promise<AdminListingListItem> {
  const listing = await load(id);
  if (listing.deletedAt) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  if (listing.status === "PUBLISHING" || listing.status === "ACTIVE") return toListingItem(listing);
  if (listing.status !== "PENDING_REVIEW") {
    throw new ApiError(409, "INVALID_STATUS", "Listing is not pending review");
  }
  const updated = await BotListingModel.findOneAndUpdate(
    { _id: listing._id, status: "PENDING_REVIEW", deletedAt: null },
    { $set: { status: "PUBLISHING", moderatedBy: actor.username, moderatedAt: new Date() } },
    { new: true },
  );
  if (!updated) {
    const again = await load(id);
    if (!again.deletedAt && (again.status === "PUBLISHING" || again.status === "ACTIVE")) {
      return toListingItem(again);
    }
    throw new ApiError(409, "INVALID_STATUS", "Listing is not pending review");
  }
  try {
    await enqueueJob("publish_listing", {
      listingId: String(updated._id),
      code: updated.code,
      approvedBy: actor.username,
    });
  } catch (error) {
    await BotListingModel.updateOne(
      { _id: updated._id, status: "PUBLISHING" },
      { $set: { status: "PENDING_REVIEW" } },
    );
    throw error;
  }
  await audit(actor, meta, "listing.approve", updated);
  return toListingItem(updated);
}

export async function rejectAdminListing(
  id: string,
  reason: string,
  actor: Actor,
  meta: RequestMeta,
): Promise<AdminListingListItem> {
  const listing = await load(id);
  if (listing.deletedAt) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  if (listing.status === "REJECTED") return toListingItem(listing);
  if (listing.status !== "PENDING_REVIEW" && listing.status !== "PUBLISHING") {
    throw new ApiError(409, "INVALID_STATUS", "Listing cannot be rejected");
  }
  const cleanReason = publicText(reason, 500);
  if (!cleanReason) throw new ApiError(422, "REASON_REQUIRED", "A reject reason is required");
  const updated = await BotListingModel.findOneAndUpdate(
    { _id: listing._id, status: { $in: ["PENDING_REVIEW", "PUBLISHING"] }, deletedAt: null },
    {
      $set: {
        status: "REJECTED",
        rejectReason: cleanReason,
        moderatedBy: actor.username,
        moderatedAt: new Date(),
      },
    },
    { new: true },
  );
  if (!updated) {
    const again = await load(id);
    if (again.status === "REJECTED") return toListingItem(again);
    throw new ApiError(409, "INVALID_STATUS", "Listing cannot be rejected");
  }
  await enqueueJob("reject_listing", {
    listingId: String(updated._id),
    code: updated.code,
    authorTelegramId: updated.authorTelegramId,
    reason: cleanReason,
    rejectedBy: actor.username,
  });
  await audit(actor, meta, "listing.reject", updated);
  return toListingItem(updated);
}

export async function withdrawAdminListing(
  id: string,
  actor: Actor,
  meta: RequestMeta,
): Promise<AdminListingListItem> {
  const listing = await load(id);
  if (listing.deletedAt) throw new ApiError(404, "LISTING_NOT_FOUND", "Listing not found");
  if (listing.status === "WITHDRAWN") return toListingItem(listing);
  if (!["PENDING_REVIEW", "PUBLISHING", "ACTIVE"].includes(listing.status)) {
    throw new ApiError(409, "INVALID_STATUS", "Listing cannot be withdrawn");
  }
  const updated = await BotListingModel.findOneAndUpdate(
    {
      _id: listing._id,
      status: { $in: ["PENDING_REVIEW", "PUBLISHING", "ACTIVE"] },
      deletedAt: null,
    },
    { $set: { status: "WITHDRAWN", moderatedBy: actor.username, moderatedAt: new Date() } },
    { new: true },
  );
  if (!updated) return toListingItem(await load(id));
  if (listing.status === "ACTIVE" || listing.status === "PUBLISHING" || listing.channelMessageIds.length > 0) {
    await enqueueJob("withdraw_listing", {
      listingId: String(updated._id),
      code: updated.code,
      channelMessageIds: listing.channelMessageIds.join(","),
    });
  }
  await audit(actor, meta, "listing.withdraw", updated);
  return toListingItem(updated);
}

export async function softDeleteAdminListing(
  id: string,
  actor: Actor,
  meta: RequestMeta,
): Promise<AdminListingListItem> {
  const listing = await load(id);
  if (listing.deletedAt) return toListingItem(listing);
  const now = new Date();
  const updated = await BotListingModel.findOneAndUpdate(
    { _id: listing._id, deletedAt: null },
    { $set: { deletedAt: now, moderatedBy: actor.username, moderatedAt: now } },
    { new: true },
  );
  if (!updated) return toListingItem(await load(id));
  if (
    listing.channelMessageIds.length > 0 ||
    listing.status === "ACTIVE" ||
    listing.status === "PUBLISHING"
  ) {
    await enqueueJob("withdraw_listing", {
      listingId: String(updated._id),
      code: updated.code,
      channelMessageIds: listing.channelMessageIds.join(","),
    });
  }
  await audit(actor, meta, "listing.delete", updated);
  return toListingItem(updated);
}

export async function revealListingPhone(
  id: string,
  actor: Actor,
  meta: RequestMeta,
): Promise<string> {
  const listing = await load(id);
  if (!listing.contactPhone) throw new ApiError(404, "PHONE_MISSING", "Listing has no phone");
  await audit(actor, meta, "listing.reveal_phone", listing);
  return listing.contactPhone;
}

export async function bulkAdminListings(
  ids: readonly string[],
  action: ListingAction,
  reason: string | undefined,
  actor: Actor,
  meta: RequestMeta,
): Promise<AdminBulkResult> {
  const unique = [...new Set(ids)];
  if (unique.length < 1 || unique.length > 20) {
    throw new ApiError(400, "INVALID_BULK", "Bulk actions accept 1 to 20 listings");
  }
  if (action === "reject" && !reason?.trim()) {
    throw new ApiError(422, "REASON_REQUIRED", "A reject reason is required");
  }
  const ok: string[] = [];
  const failed: AdminBulkResult["failed"] = [];
  for (const id of unique) {
    try {
      if (action === "approve") await approveAdminListing(id, actor, meta);
      else if (action === "reject") await rejectAdminListing(id, reason ?? "", actor, meta);
      else if (action === "withdraw") await withdrawAdminListing(id, actor, meta);
      else await softDeleteAdminListing(id, actor, meta);
      ok.push(id);
    } catch (error) {
      if (error instanceof ApiError) failed.push({ id, code: error.code, message: error.message });
      else failed.push({ id, code: "INTERNAL_ERROR", message: "Could not update listing" });
    }
  }
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "listing.bulk",
    targetType: "listing",
    meta: { action, ok: ok.length, failed: failed.length },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { ok, failed };
}

const EXPORT_HEADERS = [
  "code",
  "status",
  "city",
  "district",
  "address",
  "price",
  "dealType",
  "propertyType",
  "phoneMasked",
  "authorTelegramId",
  "createdAt",
  "publishedAt",
] as const;

export async function exportAdminListings(
  input: Omit<ListingQuery, "limit" | "cursor">,
  actor: Actor,
  meta: RequestMeta,
): Promise<{ csv: string; truncated: boolean }> {
  const filter = buildFilter(input);
  const docs = await BotListingModel.find(filter).sort({ createdAt: -1, _id: -1 }).limit(EXPORT_LIMIT + 1);
  const truncated = docs.length > EXPORT_LIMIT;
  const rows = docs.slice(0, EXPORT_LIMIT).map((listing) => {
    const item = toListingItem(listing);
    return [
      item.code,
      item.status,
      item.city,
      item.district,
      item.address,
      item.price,
      item.dealType,
      item.propertyType,
      item.contactPhoneMasked,
      item.authorTelegramId,
      item.createdAt,
      item.publishedAt ?? "",
    ];
  });
  await writeAuditLog({
    actorId: actor.id,
    actorName: actor.username,
    action: "listing.export",
    targetType: "listing",
    meta: { rows: rows.length },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  return { csv: toCsv(EXPORT_HEADERS, rows), truncated };
}
