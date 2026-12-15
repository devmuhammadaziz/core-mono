import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const schema = new Schema(
  {
    mediaId: { type: String, required: true, index: true },
    listingId: { type: String },
    url: { type: String },
    ipHash: { type: String, required: true },
    count: { type: Number, default: 1 },
    lastSeenAt: { type: Date, default: Date.now },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

schema.index({ mediaId: 1, ipHash: 1 }, { unique: true });

export type MediaReportDocument = InferSchemaType<typeof schema> & {
  _id: mongoose.Types.ObjectId;
};

export const MediaReportModel: Model<MediaReportDocument> =
  mongoose.models.MediaReport ?? mongoose.model<MediaReportDocument>("MediaReport", schema);
