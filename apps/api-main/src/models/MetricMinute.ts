import { METRIC_CLIENT_KINDS } from "@core/shared-types";
import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

const histogramSchema = new Schema(
  {
    b25: { type: Number, required: true, default: 0 },
    b50: { type: Number, required: true, default: 0 },
    b100: { type: Number, required: true, default: 0 },
    b250: { type: Number, required: true, default: 0 },
    b500: { type: Number, required: true, default: 0 },
    b1000: { type: Number, required: true, default: 0 },
    b2500: { type: Number, required: true, default: 0 },
    bInf: { type: Number, required: true, default: 0 },
  },
  { _id: false },
);

const metricMinuteSchema = new Schema(
  {
    minute: { type: Date, required: true },
    route: { type: String, required: true, maxlength: 160 },
    method: { type: String, required: true, maxlength: 8 },
    kind: { type: String, required: true, enum: METRIC_CLIENT_KINDS },
    count: { type: Number, required: true, default: 0 },
    c4xx: { type: Number, required: true, default: 0 },
    c5xx: { type: Number, required: true, default: 0 },
    sumMs: { type: Number, required: true, default: 0 },
    maxMs: { type: Number, required: true, default: 0 },
    histogram: { type: histogramSchema, required: true, default: () => ({}) },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: false, collection: "metrics_minute" },
);

metricMinuteSchema.index({ minute: 1, route: 1, method: 1, kind: 1 }, { unique: true });
metricMinuteSchema.index({ minute: 1 }, { expireAfterSeconds: THIRTY_DAYS_SECONDS });

export type MetricMinuteDocument = InferSchemaType<typeof metricMinuteSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const MetricMinuteModel: Model<MetricMinuteDocument> =
  mongoose.models.MetricMinute ??
  mongoose.model<MetricMinuteDocument>("MetricMinute", metricMinuteSchema);
