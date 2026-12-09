import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import {
  BROADCAST_AUDIENCES,
  type BroadcastAudience,
  type BroadcastStatus,
} from "@core/shared-types";

const BROADCAST_STATUSES = [
  "draft",
  "scheduled",
  "sending",
  "sent",
  "failed",
  "cancelled",
] as const satisfies readonly BroadcastStatus[];

const broadcastSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    bodyHtml: { type: String, required: true, maxlength: 8000 },
    audience: {
      type: String,
      enum: BROADCAST_AUDIENCES as unknown as BroadcastAudience[],
      required: true,
    },
    status: {
      type: String,
      enum: BROADCAST_STATUSES,
      required: true,
      default: "draft",
    },
    scheduledAt: { type: Date },
    sentAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
    targeted: { type: Number, required: true, default: 0, min: 0 },
    sent: { type: Number, required: true, default: 0, min: 0 },
    failed: { type: Number, required: true, default: 0, min: 0 },
    isDemo: { type: Boolean, default: false },
    createdAt: { type: Date, required: true, default: Date.now },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false },
);

broadcastSchema.index({ status: 1, scheduledAt: 1 });
broadcastSchema.index({ createdAt: -1 });
broadcastSchema.index({ audience: 1, status: 1 });

export type BroadcastDocument = InferSchemaType<typeof broadcastSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const BroadcastModel: Model<BroadcastDocument> =
  mongoose.models.Broadcast ?? mongoose.model<BroadcastDocument>("Broadcast", broadcastSchema);
