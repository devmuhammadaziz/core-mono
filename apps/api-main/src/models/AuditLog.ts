import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const auditLogSchema = new Schema(
  {
    actorId: { type: String, required: true, trim: true, maxlength: 64 },
    actorName: { type: String, required: true, trim: true, maxlength: 120 },
    action: { type: String, required: true, trim: true, maxlength: 64 },
    targetType: { type: String, trim: true, maxlength: 32 },
    targetId: { type: String, trim: true, maxlength: 64 },
    meta: { type: Schema.Types.Mixed },
    ip: { type: String, maxlength: 64 },
    userAgent: { type: String, maxlength: 256 },
    at: { type: Date, required: true, default: Date.now },
    adminTelegramId: { type: String, trim: true, maxlength: 32 },
    listingId: { type: Schema.Types.ObjectId, ref: "BotListing" },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: false },
);

auditLogSchema.index({ at: -1 });
auditLogSchema.index({ actorId: 1, at: -1 });
auditLogSchema.index({ action: 1, at: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, at: -1 });
auditLogSchema.index({ listingId: 1, at: -1 });
auditLogSchema.index({ adminTelegramId: 1, at: -1 });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AuditLogModel: Model<AuditLogDocument> =
  mongoose.models.AuditLog ?? mongoose.model<AuditLogDocument>("AuditLog", auditLogSchema);
