import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const schema = new Schema(
  {
    day: { type: Date, required: true, unique: true },
    classA: { type: Number, default: 0 },
    classB: { type: Number, default: 0 },
    puts: { type: Number, default: 0 },
    /** Logical photos uploaded (1 user image = 1, even though R2 stores 3 variants). */
    photos: { type: Number, default: 0 },
    deletes: { type: Number, default: 0 },
    heads: { type: Number, default: 0 },
    gets: { type: Number, default: 0 },
    errorCount: { type: Number, default: 0 },
    bytesUploaded: { type: Number, default: 0 },
    latencySumMs: { type: Number, default: 0 },
    latencyCount: { type: Number, default: 0 },
    latencyP50Ms: { type: Number, default: 0 },
    latencyP95Ms: { type: Number, default: 0 },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

export type StorageStatsDailyDocument = InferSchemaType<typeof schema> & {
  _id: mongoose.Types.ObjectId;
};

export const StorageStatsDailyModel: Model<StorageStatsDailyDocument> =
  mongoose.models.StorageStatsDaily ??
  mongoose.model<StorageStatsDailyDocument>("StorageStatsDaily", schema);
