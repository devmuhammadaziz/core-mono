import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const userSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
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

userSessionSchema.index({ userId: 1, createdAt: -1 });
userSessionSchema.index({ familyId: 1, revokedAt: 1 });
userSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type UserSessionDocument = InferSchemaType<typeof userSessionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const UserSessionModel: Model<UserSessionDocument> =
  mongoose.models.UserSession ??
  mongoose.model<UserSessionDocument>("UserSession", userSessionSchema);
