import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const conversationSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sellerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    buyerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    lastMessage: { type: String, default: "", trim: true, maxlength: 500 },
    lastMessageAt: { type: Date, default: null },
    buyerLastReadAt: { type: Date, default: null },
    sellerLastReadAt: { type: Date, default: null },
    status: { type: String, enum: ["Active", "Closed"], default: "Active", required: true },
  },
  { timestamps: true, versionKey: false },
);

conversationSchema.pre("validate", function validateParticipants(next) {
  if (this.buyerId && this.sellerId && this.buyerId.equals(this.sellerId)) {
    this.invalidate("buyerId", "A user cannot start a conversation with themselves.");
  }
  next();
});

conversationSchema.index({ productId: 1, sellerId: 1, buyerId: 1 }, { unique: true });
conversationSchema.index({ sellerId: 1, lastMessageAt: -1 });
conversationSchema.index({ buyerId: 1, lastMessageAt: -1 });
conversationSchema.index({ lastMessageAt: -1 });

export default models.Conversation || model("Conversation", conversationSchema);
