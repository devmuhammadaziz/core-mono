import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ONE_HUNDRED_EIGHTY_DAYS_SECONDS = 180 * 24 * 60 * 60;

const telemetryEventSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 64 },
    anonymousId: { type: String, required: true, trim: true, maxlength: 64 },
    sessionId: { type: String, trim: true, maxlength: 64 },
    path: { type: String, trim: true, maxlength: 200 },
    props: { type: Schema.Types.Mixed },
    at: { type: Date, required: true, default: Date.now },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: false, collection: "telemetry_events" },
);

telemetryEventSchema.index({ at: 1 }, { expireAfterSeconds: ONE_HUNDRED_EIGHTY_DAYS_SECONDS });
telemetryEventSchema.index({ name: 1, at: -1 });
telemetryEventSchema.index({ anonymousId: 1, at: -1 });

export type TelemetryEventDocument = InferSchemaType<typeof telemetryEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const TelemetryEventModel: Model<TelemetryEventDocument> =
  mongoose.models.TelemetryEvent ??
  mongoose.model<TelemetryEventDocument>("TelemetryEvent", telemetryEventSchema);
