import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { BotLanguage, UserRole } from "@core/shared-types";

const userSchema = new Schema(
  {
    email: { type: String, sparse: true, unique: true, trim: true, lowercase: true },
    phone: { type: String, sparse: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String },
    role: {
      type: String,
      enum: ["user", "admin"] as UserRole[],
      default: "user",
    },
    telegramId: { type: Number, sparse: true, unique: true },
    username: { type: String, trim: true },
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    phoneVerified: { type: Boolean, default: false },
    language: {
      type: String,
      enum: ["ru", "kk"] as BotLanguage[],
      default: "ru",
    },
    source: {
      type: String,
      enum: ["telegram", "web"],
      default: "web",
    },
    isBlocked: { type: Boolean, default: false },
    listingsCount: { type: Number, default: 0, min: 0 },
    isDemo: { type: Boolean, default: false },
    lastSeenAt: { type: Date },
    registeredAt: { type: Date },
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