import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const adminSessionSchema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    familyId: { type: String, required: true },
    replacedById: { type: Schema.Types.ObjectId },
    ip: { type: String, maxlength: 64 },
    userAgent: { type: String, maxlength: 256 },
    createdAt: { type: Date, required: true, default: Date.now },
    lastUsedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    revokeReason: { type: String, maxlength: 32 },
  },
  { timestamps: false },
);

adminSessionSchema.index({ adminId: 1, createdAt: -1 });
adminSessionSchema.index({ familyId: 1, revokedAt: 1 });
adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AdminSessionDocument = InferSchemaType<typeof adminSessionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AdminSessionModel: Model<AdminSessionDocument> =
  mongoose.models.AdminSession ??
  mongoose.model<AdminSessionDocument>("AdminSession", adminSessionSchema);
