import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const reportSchema = new Schema({
  reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  targetType: { type: String, enum: ["Product", "User"], required: true, index: true },
  targetId: { type: Schema.Types.ObjectId, required: true },
  reason: { type: String, enum: ["Inappropriate content", "Spam or fake listing", "Prohibited item", "Suspicious user", "Other"], required: true },
  details: { type: String, default: "", trim: true, maxlength: 500 },
  status: { type: String, enum: ["Open", "Reviewed", "Dismissed", "Actioned"], default: "Open", index: true },
  adminNote: { type: String, default: "", trim: true, maxlength: 500 },
  reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

reportSchema.index({ targetType: 1, targetId: 1, status: 1 });
reportSchema.index({ reporterId: 1, createdAt: -1 });

export default models.Report || model("Report", reportSchema);
