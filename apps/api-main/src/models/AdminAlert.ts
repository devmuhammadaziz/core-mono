import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { AdminAlertSeverity, AdminAlertStatus } from "@core/shared-types";

const adminAlertSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    severity: {
      type: String,
      enum: ["info", "warning", "critical"] as AdminAlertSeverity[],
      required: true,
    },
    status: {
      type: String,
      enum: ["open", "acknowledged", "resolved"] as AdminAlertStatus[],
      required: true,
      default: "open",
    },
    source: { type: String, required: true, trim: true, maxlength: 64 },
    incidentId: { type: Schema.Types.ObjectId, ref: "Incident" },
    createdAt: { type: Date, required: true, default: Date.now },
    acknowledgedAt: { type: Date },
    resolvedAt: { type: Date },
  },
  { timestamps: false },
);

adminAlertSchema.index({ status: 1, createdAt: -1 });
adminAlertSchema.index({ source: 1, createdAt: -1 });
adminAlertSchema.index({ incidentId: 1, status: 1 });

export type AdminAlertDocument = InferSchemaType<typeof adminAlertSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AdminAlertModel: Model<AdminAlertDocument> =
  mongoose.models.AdminAlert ?? mongoose.model<AdminAlertDocument>("AdminAlert", adminAlertSchema);
