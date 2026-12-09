import type {
  BotCity,
  BotDistrict,
  BotPhoto,
  TelegramListingDTO,
  TelegramUserDTO,
} from "@core/shared-types";
import type { BotListingDocument } from "../../models/BotListing";
import type { UserDocument } from "../../models/User";

function iso(date: Date | undefined | null): string | undefined {
  if (!date) {
    return undefined;
  }
  return date instanceof Date ? date.toISOString() : new Date(date).toISOString();
}

export function toTelegramUserDTO(user: UserDocument): TelegramUserDTO {
  if (user.telegramId == null) {
    throw new Error("User is not a Telegram user");
  }

  return {
    id: String(user._id),
    telegramId: user.telegramId,
    username: user.username ?? undefined,
    firstName: user.firstName ?? undefined,
    lastName: user.lastName ?? undefined,
    phone: user.phone ?? undefined,
    phoneVerified: user.phoneVerified ?? false,
    language: user.language ?? "ru",
    source: user.source === "telegram" ? "telegram" : "web",
    role: user.role,
    isBlocked: user.isBlocked ?? false,
    listingsCount: user.listingsCount ?? 0,
    lastSeenAt: iso(user.lastSeenAt),
    registeredAt: iso(user.registeredAt),
    createdAt: iso(user.createdAt) ?? new Date().toISOString(),
  };
}

function mapPhotos(photos: BotListingDocument["photos"]): BotPhoto[] {
  return photos.map((photo) => ({
    tgFileId: photo.tgFileId,
    tgFileUniqueId: photo.tgFileUniqueId,
    width: photo.width ?? undefined,
    height: photo.height ?? undefined,
    url: photo.url ?? undefined,
  }));
}

export function toTelegramListingDTO(listing: BotListingDocument): TelegramListingDTO {
  return {
    id: String(listing._id),
    code: listing.code,
    dealType: listing.dealType,
    propertyType: listing.propertyType,
    ownerType: listing.ownerType,
    city: (listing.city ?? "astana") as BotCity,
    district: listing.district as BotDistrict,
    address: listing.address,
    complex: listing.complex ?? undefined,
    details: (listing.details as Record<string, unknown>) ?? {},
    price: listing.price,
    deposit: listing.deposit ?? undefined,
    description: listing.description ?? undefined,
    photos: mapPhotos(listing.photos),
    contactPhone: listing.contactPhone,
    whatsapp: listing.whatsapp ?? false,
    telegramUsername: listing.telegramUsername ?? undefined,
    authorId: String(listing.authorId),
    authorTelegramId: listing.authorTelegramId,
    source: "telegram",
    status: listing.status,
    rejectReason: listing.rejectReason ?? undefined,
    channelMessageIds:
      listing.channelMessageIds.length > 0 ? listing.channelMessageIds : undefined,
    moderatedBy: listing.moderatedBy ?? undefined,
    moderatedAt: iso(listing.moderatedAt),
    publishedAt: iso(listing.publishedAt),
    expiresAt: iso(listing.expiresAt),
    contentHash: listing.contentHash,
    createdAt: iso(listing.createdAt) ?? new Date().toISOString(),
  };
}