import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const favouriteSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

favouriteSchema.index({ userId: 1, productId: 1 }, { unique: true });
favouriteSchema.index({ userId: 1 });

export default models.Favourite || model("Favourite", favouriteSchema);
