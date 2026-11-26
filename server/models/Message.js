import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const messageSchema = new Schema(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      validate: {
        validator(value) {
          return this.messageType === "System" ? value == null : value != null;
        },
        message: "System messages must not have a sender; user messages require one.",
      },
    },
    messageType: {
      type: String,
      enum: ["Text", "Image", "System"],
      required: true,
      default: "Text",
    },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    sentAt: { type: Date, default: Date.now, required: true, index: true },
    editedAt: { type: Date, default: null },
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { versionKey: false },
);

messageSchema.index({ conversationId: 1, sentAt: 1 });

export default models.Message || model("Message", messageSchema);
