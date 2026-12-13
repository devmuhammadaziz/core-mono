import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { UserRole } from "@core/shared-types";

export const USER_TYPES = ["looking", "posting", "both"] as const;
export type UserType = (typeof USER_TYPES)[number];

export const USER_LANGUAGES = ["ru", "kk", "en"] as const;
export type UserLanguage = (typeof USER_LANGUAGES)[number];

const userSchema = new Schema(
  {
    email: { type: String, sparse: true, unique: true, trim: true, lowercase: true },
    phone: { type: String, sparse: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    avatarUrl: { type: String, trim: true, maxlength: 500 },
    passwordHash: { type: String },
    googleId: { type: String, sparse: true, unique: true, trim: true },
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
      enum: USER_LANGUAGES,
      default: "ru",
    },
    city: { type: String, trim: true, maxlength: 64 },
    userType: {
      type: String,
      enum: USER_TYPES,
    },
    onboardingCompleted: { type: Boolean, default: false },
    source: {
      type: String,
      enum: ["telegram", "web", "google"],
      default: "web",
    },
    isBlocked: { type: Boolean, default: false },
    listingsCount: { type: Number, default: 0, min: 0 },
    isDemo: { type: Boolean, default: false },
    lastSeenAt: { type: Date },
    registeredAt: { type: Date },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  },
);

userSchema.pre("save", function setUpdatedAt(next) {
  this.updatedAt = new Date();
  next();
});

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const UserModel: Model<UserDocument> =
  mongoose.models.User ?? mongoose.model<UserDocument>("User", userSchema);
