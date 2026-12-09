import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

const errorEventSchema = new Schema(
  {
    at: { type: Date, required: true, default: Date.now },
    message: { type: String, required: true, maxlength: 500 },
    name: { type: String, maxlength: 80 },
    code: { type: String, maxlength: 64 },
    path: { type: String, maxlength: 200 },
    method: { type: String, maxlength: 8 },
    status: { type: Number },
    requestId: { type: String, maxlength: 64 },
    fingerprint: { type: String, maxlength: 64 },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: false },
);

errorEventSchema.index({ at: 1 }, { expireAfterSeconds: SEVEN_DAYS_SECONDS });
errorEventSchema.index({ fingerprint: 1, at: -1 });
errorEventSchema.index({ code: 1, at: -1 });

export type ErrorEventDocument = InferSchemaType<typeof errorEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ErrorEventModel: Model<ErrorEventDocument> =
  mongoose.models.ErrorEvent ?? mongoose.model<ErrorEventDocument>("ErrorEvent", errorEventSchema);
