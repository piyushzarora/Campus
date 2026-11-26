import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const productSchema = new Schema(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    listingType: { type: String, enum: ["Sell", "Donate"], required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    subcategoryId: { type: Schema.Types.ObjectId, required: true, index: true },
    images: {
      type: [{ type: String, trim: true, maxlength: 2048 }],
      required: true,
      validate: {
        validator: (images) => images.length >= 1 && images.length <= 5,
        message: "A listing must include between 1 and 5 images.",
      },
    },
    price: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator(value) {
          return this.listingType === "Donate" ? value === 0 : value >= 1;
        },
        message: "Sell listings require a price of at least ₹1; donations must be free.",
      },
    },
    condition: { type: String, enum: ["New", "Like New", "Good", "Fair"], required: true },
    productStatus: {
      type: String,
      enum: ["Available", "Reserved", "Sold"],
      default: "Available",
      required: true,
      index: true,
    },
    reservedBuyerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reservedAt: { type: Date, default: null },
    reservationExpiresAt: { type: Date, default: null, index: true },
    soldToBuyerId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    soldAt: { type: Date, default: null },
    priceUpdatedAt: { type: Date, default: null },
    viewsCount: { type: Number, default: 0, min: 0 },
    isArchived: { type: Boolean, default: false, index: true },
    archivedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

productSchema.index({ title: "text", description: "text" });
productSchema.index({ sellerId: 1, createdAt: -1 });
productSchema.index({ categoryId: 1, subcategoryId: 1, productStatus: 1 });

export default models.Product || model("Product", productSchema);
