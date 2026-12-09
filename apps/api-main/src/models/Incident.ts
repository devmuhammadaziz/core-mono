import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { IncidentSeverity, IncidentStatus } from "@core/shared-types";

const incidentSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    summary: { type: String, required: true, default: "", maxlength: 2000 },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"] as IncidentSeverity[],
      required: true,
    },
    status: {
      type: String,
      enum: ["open", "acknowledged", "resolved"] as IncidentStatus[],
      required: true,
      default: "open",
    },
    source: { type: String, required: true, trim: true, maxlength: 64 },
    openedAt: { type: Date, required: true, default: Date.now },
    acknowledgedAt: { type: Date },
    resolvedAt: { type: Date },
    updatedAt: { type: Date, required: true, default: Date.now },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: false },
);

incidentSchema.index({ status: 1, severity: 1, openedAt: -1 });
incidentSchema.index({ source: 1, status: 1, openedAt: -1 });

export type IncidentDocument = InferSchemaType<typeof incidentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const IncidentModel: Model<IncidentDocument> =
  mongoose.models.Incident ?? mongoose.model<IncidentDocument>("Incident", incidentSchema);
