import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const telemetrySaltSchema = new Schema(
  {
    salt: { type: String, required: true, maxlength: 128 },
    active: { type: Boolean, required: true, default: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false, collection: "telemetry_salts" },
);

telemetrySaltSchema.index(
  { active: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);

export type TelemetrySaltDocument = InferSchemaType<typeof telemetrySaltSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const TelemetrySaltModel: Model<TelemetrySaltDocument> =
  mongoose.models.TelemetrySalt ??
  mongoose.model<TelemetrySaltDocument>("TelemetrySalt", telemetrySaltSchema);
