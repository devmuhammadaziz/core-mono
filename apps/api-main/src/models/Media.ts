import mongoose, { Schema, type HydratedDocument, type InferSchemaType, type Model } from "mongoose";

const variantSchema = new Schema(
  {
    key: { type: String, required: true },
    url: { type: String, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    bytes: { type: Number, required: true },
  },
  { _id: false },
);

const mediaSchema = new Schema(
  {
    ownerUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    source: { type: String, enum: ["web", "telegram"], required: true },
    listingId: { type: Schema.Types.ObjectId, ref: "BotListing", default: null, index: true },
    status: {
      type: String,
      enum: ["pending", "attached", "deleted"],
      default: "pending",
      index: true,
    },
    baseKey: { type: String, required: true },
    variants: {
      thumb: { type: variantSchema, required: true },
      card: { type: variantSchema, required: true },
      full: { type: variantSchema, required: true },
    },
    blurDataUrl: { type: String, required: true },
    originalBytes: { type: Number, required: true },
    mime: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, index: true },
    attachedAt: { type: Date },
  },
  { timestamps: false },
);

mediaSchema.index({ status: 1, createdAt: 1 });

type MediaFields = InferSchemaType<typeof mediaSchema>;

export type MediaDocument = HydratedDocument<MediaFields>;

export const MediaModel: Model<MediaFields> =
  mongoose.models.Media ?? mongoose.model<MediaFields>("Media", mediaSchema);
