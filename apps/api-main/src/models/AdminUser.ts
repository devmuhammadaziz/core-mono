import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { AdminRole } from "@core/shared-types";

const adminUserSchema = new Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 32,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["owner"] as AdminRole[],
      required: true,
      default: "owner",
    },
    telegramId: { type: Number },
    mustChangePassword: { type: Boolean, required: true, default: true },
    failedLogins: { type: Number, required: true, default: 0, min: 0 },
    lockedUntil: { type: Date },
    lastLoginAt: { type: Date },
    disabled: { type: Boolean, required: true, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

adminUserSchema.index({ telegramId: 1 }, { unique: true, sparse: true });

export type AdminUserDocument = InferSchemaType<typeof adminUserSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AdminUserModel: Model<AdminUserDocument> =
  mongoose.models.AdminUser ?? mongoose.model<AdminUserDocument>("AdminUser", adminUserSchema);
