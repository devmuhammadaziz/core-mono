import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { UserRole } from "@core/shared-types";

const userSchema = new Schema(
  {
    email: { type: String, sparse: true, unique: true, trim: true, lowercase: true },
    phone: { type: String, sparse: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["user", "admin"] as UserRole[],
      default: "user",
    },
    telegramId: { type: String, sparse: true, unique: true },
    createdAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  }
);

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const UserModel: Model<UserDocument> =
  mongoose.models.User ?? mongoose.model<UserDocument>("User", userSchema);
