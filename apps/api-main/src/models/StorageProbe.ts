import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const schema = new Schema(
  {
    at: { type: Date, default: Date.now },
    ok: { type: Boolean, required: true },
    putMs: { type: Number, default: 0 },
    getMs: { type: Number, default: 0 },
    deleteMs: { type: Number, default: 0 },
    publicMs: { type: Number },
    error: { type: String },
  },
  { timestamps: false },
);

// TTL index only (do not also set index: true on `at`)
schema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 });

export type StorageProbeDocument = InferSchemaType<typeof schema> & {
  _id: mongoose.Types.ObjectId;
};

export const StorageProbeModel: Model<StorageProbeDocument> =
  mongoose.models.StorageProbe ?? mongoose.model<StorageProbeDocument>("StorageProbe", schema);
