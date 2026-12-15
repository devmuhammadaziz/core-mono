import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type {
  BotCity,
  BotListingStatus,
  BotOwnerType,
  BotPropertyType,
  DealType,
} from "@core/shared-types";
import { CITIES } from "@core/shared-types";

const botPhotoSchema = new Schema(
  {
    mediaId: { type: String },
    tgFileId: { type: String, default: "" },
    tgFileUniqueId: { type: String, default: "" },
    width: { type: Number },
    height: { type: Number },
    url: { type: String },
    thumbUrl: { type: String },
    cardUrl: { type: String },
    blurDataUrl: { type: String },
  },
  { _id: false }
);

const botListingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    dealType: {
      type: String,
      enum: ["rent", "sale"] as DealType[],
      required: true,
    },
    propertyType: {
      type: String,
      enum: ["apartment", "house", "room", "commercial", "land"] as BotPropertyType[],
      required: true,
    },
    ownerType: {
      type: String,
      enum: ["owner", "agent", "developer"] as BotOwnerType[],
      required: true,
    },
    city: {
      type: String,
      enum: [...CITIES] as BotCity[],
      required: true,
      default: "astana",
      index: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
    },
    address: { type: String, required: true, trim: true },
    complex: { type: String, trim: true },
    details: { type: Schema.Types.Mixed, default: {} },
    price: { type: Number, required: true, min: 0 },
    deposit: { type: Number, min: 0 },
    description: { type: String, trim: true },
    photos: { type: [botPhotoSchema], required: true },
    contactPhone: { type: String, required: true, trim: true },
    whatsapp: { type: Boolean, default: false },
    telegramUsername: { type: String, trim: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    authorTelegramId: { type: Number, index: true },
    source: { type: String, enum: ["telegram", "web"], default: "telegram" },
    status: {
      type: String,
      enum: [
        "PENDING_REVIEW",
        "PUBLISHING",
        "ACTIVE",
        "REJECTED",
        "WITHDRAWN",
        "EXPIRED",
      ] as BotListingStatus[],
      default: "PENDING_REVIEW",
    },
    rejectReason: { type: String, trim: true },
    channelMessageIds: { type: [Number], default: [] },
    moderatedBy: { type: String, trim: true },
    moderatedAt: { type: Date },
    publishedAt: { type: Date },
    expiresAt: { type: Date },
    contentHash: { type: String, required: true, index: true },
    deletedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  }
);

botListingSchema.index({ status: 1, createdAt: -1 });
botListingSchema.index({ deletedAt: 1, status: 1, createdAt: -1 });
botListingSchema.index({ authorTelegramId: 1, createdAt: -1 });
botListingSchema.index({ status: 1, city: 1, district: 1, price: 1, createdAt: -1 });

export type BotListingDocument = InferSchemaType<typeof botListingSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const BotListingModel: Model<BotListingDocument> =
  mongoose.models.BotListing ??
  mongoose.model<BotListingDocument>("BotListing", botListingSchema);