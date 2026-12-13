import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const LOGIN_TOKEN_STATUSES = ["pending", "ready", "conflict", "expired", "used"] as const;
export type LoginTokenStatus = (typeof LOGIN_TOKEN_STATUSES)[number];

const loginTokenSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: LOGIN_TOKEN_STATUSES,
      default: "pending",
      required: true,
    },
    /** Optional: logged-in Google user trying to link Telegram */
    linkingUserId: { type: Schema.Types.ObjectId, ref: "User" },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    telegramId: { type: Number },
    phone: { type: String, trim: true },
    conflictReason: { type: String, maxlength: 200 },
    conflictCode: { type: String, maxlength: 64 },
    createdAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    completedAt: { type: Date },
  },
  { timestamps: false },
);

loginTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
loginTokenSchema.index({ status: 1, createdAt: -1 });

export type LoginTokenDocument = InferSchemaType<typeof loginTokenSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const LoginTokenModel: Model<LoginTokenDocument> =
  mongoose.models.LoginToken ??
  mongoose.model<LoginTokenDocument>("LoginToken", loginTokenSchema);
