import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const BOT_JOB_STATUSES = ["pending", "running", "succeeded", "failed", "cancelled"] as const;

const botJobSchema = new Schema(
  {
    type: { type: String, required: true, trim: true, maxlength: 64 },
    status: { type: String, enum: BOT_JOB_STATUSES, required: true, default: "pending" },
    payload: { type: Schema.Types.Mixed, default: {} },
    runAt: { type: Date, required: true, default: Date.now },
    attempts: { type: Number, required: true, default: 0, min: 0 },
    maxAttempts: { type: Number, required: true, default: 5, min: 1 },
    lastError: { type: String, maxlength: 500 },
    lockedAt: { type: Date },
    workerId: { type: String, trim: true, maxlength: 64 },
    finishedAt: { type: Date },
    isDemo: { type: Boolean, default: false },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false },
);

botJobSchema.index({ status: 1, runAt: 1 });
botJobSchema.index({ type: 1, createdAt: -1 });
botJobSchema.index({ lockedAt: 1 }, { sparse: true });

export type BotJobDocument = InferSchemaType<typeof botJobSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const BotJobModel: Model<BotJobDocument> =
  mongoose.models.BotJob ?? mongoose.model<BotJobDocument>("BotJob", botJobSchema);
