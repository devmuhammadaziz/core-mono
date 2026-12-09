import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const APP_SETTINGS_KEY = "global";

const bannerTextSchema = new Schema(
  {
    ru: { type: String, default: "", maxlength: 300 },
    kk: { type: String, default: "", maxlength: 300 },
    en: { type: String, default: "", maxlength: 300 },
  },
  { _id: false },
);

const appSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: APP_SETTINGS_KEY },
    maintenanceMode: { type: Boolean, required: true, default: false },
    maintenanceMessage: { type: String, default: "", maxlength: 300 },
    registrationsOpen: { type: Boolean, required: true, default: true },
    listingsOpen: { type: Boolean, required: true, default: true },
    dailyPostLimit: { type: Number, required: true, default: 5, min: 1 },
    maxPendingPerUser: { type: Number, required: true, default: 3, min: 1 },
    bannerEnabled: { type: Boolean, required: true, default: false },
    bannerLevel: {
      type: String,
      required: true,
      enum: ["info", "warning", "critical"],
      default: "info",
    },
    bannerMessage: { type: String, default: "", maxlength: 300 },
    bannerText: { type: bannerTextSchema, default: () => ({ ru: "", kk: "", en: "" }) },
    telegramAlertsEnabled: { type: Boolean, required: true, default: true },
    updatedAt: { type: Date, required: true, default: Date.now },
    updatedBy: { type: String, maxlength: 64 },
  },
  { timestamps: false },
);

export type AppSettingsDocument = InferSchemaType<typeof appSettingsSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AppSettingsModel: Model<AppSettingsDocument> =
  mongoose.models.AppSettings ??
  mongoose.model<AppSettingsDocument>("AppSettings", appSettingsSchema);
