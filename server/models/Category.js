import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const subcategorySchema = new Schema(
  { name: { type: String, required: true, trim: true, maxlength: 80 } },
  { _id: true },
);

const categorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", trim: true, maxlength: 300 },
    icon: { type: String, default: "📦", trim: true, maxlength: 80 },
    subcategories: { type: [subcategorySchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false },
);

export default models.Category || model("Category", categorySchema);
