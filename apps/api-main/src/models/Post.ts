import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { PostSource, PostStatus } from "@core/shared-types";

const postSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    district: { type: String, required: true, trim: true },
    rooms: { type: Number, required: true, min: 0 },
    contactPhone: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["PENDING_PAYMENT", "ACTIVE", "REJECTED"] as PostStatus[],
      default: "PENDING_PAYMENT",
    },
    source: {
      type: String,
      enum: ["web", "telegram"] as PostSource[],
      default: "web",
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    createdAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  }
);

export type PostDocument = InferSchemaType<typeof postSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PostModel: Model<PostDocument> =
  mongoose.models.Post ?? mongoose.model<PostDocument>("Post", postSchema);
