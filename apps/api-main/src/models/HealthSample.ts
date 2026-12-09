import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { HEALTH_SERVICES } from "../modules/health/health.constants";

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

const healthSampleSchema = new Schema(
  {
    at: { type: Date, required: true, default: Date.now },
    service: { type: String, required: true, enum: [...HEALTH_SERVICES], maxlength: 64 },
    status: { type: String, enum: ["ok", "degraded", "down"], required: true },
    database: { type: String, enum: ["connected", "disconnected"], required: true },
    latencyMs: { type: Number, min: 0 },
    botOk: { type: Boolean },
    details: { type: Schema.Types.Mixed },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: false },
);

healthSampleSchema.index({ at: 1 }, { expireAfterSeconds: THIRTY_DAYS_SECONDS });
healthSampleSchema.index({ service: 1, at: -1 });

export type HealthSampleDocument = InferSchemaType<typeof healthSampleSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const HealthSampleModel: Model<HealthSampleDocument> =
  mongoose.models.HealthSample ??
  mongoose.model<HealthSampleDocument>("HealthSample", healthSampleSchema);
