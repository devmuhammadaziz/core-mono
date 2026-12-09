import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const auditLogSchema = new Schema(
  {
    adminTelegramId: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    listingId: { type: Schema.Types.ObjectId, ref: "BotListing", required: true },
    at: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

auditLogSchema.index({ listingId: 1, at: -1 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AuditLogModel: Model<AuditLogDocument> =
  mongoose.models.AuditLog ??
  mongoose.model<AuditLogDocument>("AuditLog", auditLogSchema);