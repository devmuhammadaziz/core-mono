import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const SUPPORT_STATUSES = ["open", "resolved"] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const SUPPORT_SOURCES = ["web", "telegram"] as const;
export type SupportSource = (typeof SUPPORT_SOURCES)[number];

const supportMessageSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    telegramId: { type: Number },
    telegramUsername: { type: String, trim: true, maxlength: 64 },
    telegramChatId: { type: Number },
    phone: { type: String, trim: true, maxlength: 20 },
    name: { type: String, trim: true, maxlength: 120 },
    reason: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 1000 },
    source: {
      type: String,
      enum: SUPPORT_SOURCES,
      default: "web",
      required: true,
    },
    status: {
      type: String,
      enum: SUPPORT_STATUSES,
      default: "open",
      required: true,
    },
    adminReply: { type: String, maxlength: 2000 },
    repliedAt: { type: Date },
    repliedBy: { type: Schema.Types.ObjectId, ref: "AdminUser" },
    ip: { type: String, maxlength: 64 },
    createdAt: { type: Date, required: true, default: Date.now },
    resolvedAt: { type: Date },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "AdminUser" },
  },
  { timestamps: false },
);

supportMessageSchema.index({ status: 1, createdAt: -1 });
supportMessageSchema.index({ userId: 1, createdAt: -1 });
supportMessageSchema.index({ telegramId: 1, createdAt: -1 });

export type SupportMessageDocument = InferSchemaType<typeof supportMessageSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SupportMessageModel: Model<SupportMessageDocument> =
  mongoose.models.SupportMessage ??
  mongoose.model<SupportMessageDocument>("SupportMessage", supportMessageSchema);
