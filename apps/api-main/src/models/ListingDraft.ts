import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const listingDraftSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    data: { type: Schema.Types.Mixed, required: true, default: {} },
    step: { type: String, maxlength: 64 },
    updatedAt: { type: Date, required: true, default: Date.now },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false },
);

listingDraftSchema.index({ updatedAt: -1 });

export type ListingDraftDocument = InferSchemaType<typeof listingDraftSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ListingDraftModel: Model<ListingDraftDocument> =
  mongoose.models.ListingDraft ??
  mongoose.model<ListingDraftDocument>("ListingDraft", listingDraftSchema);
