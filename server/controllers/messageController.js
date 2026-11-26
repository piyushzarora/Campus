import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { createMessage } from "../services/chat.js";
import { deleteCloudinaryImages } from "../middleware/upload.js";
import { emitToConversation } from "../socket/hub.js";

function validId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function memberConversation(conversationId, userId, { activeOnly = false } = {}) {
  if (!validId(conversationId)) return null;
  const query = { _id: conversationId, $or: [{ buyerId: userId }, { sellerId: userId }] };
  if (activeOnly) query.status = "Active";
  return Conversation.findOne(query);
}

export async function requireActiveConversation(request, response, next) {
  const conversation = await memberConversation(request.params.id, request.authUser._id, { activeOnly: true });
  if (!conversation) return response.status(404).json({ error: "ConversationUnavailable", message: "This conversation is unavailable or closed." });
  request.chatConversation = conversation;
  return next();
}

export async function listMessages(request, response) {
  const conversation = await memberConversation(request.params.id, request.authUser._id);
  if (!conversation) return response.status(404).json({ error: "ConversationNotFound", message: "Conversation not found." });
  const limit = Math.min(Math.max(Number(request.query.limit) || 100, 1), 200);
  const query = { conversationId: conversation._id };
  const cursor = request.query.afterId || request.query.beforeId;
  if (cursor) {
    if (!validId(cursor)) return response.status(400).json({ error: "InvalidCursor", message: "The message cursor is invalid." });
  }
  if (request.query.afterId) {
    query._id = { $gt: request.query.afterId };
  } else if (request.query.beforeId) {
    query._id = { $lt: request.query.beforeId };
  }
  const descending = !request.query.afterId;
  let messages = await Message.find(query).sort({ sentAt: descending ? -1 : 1, _id: descending ? -1 : 1 }).limit(limit).populate("senderId", "name profileImage").lean();
  if (descending) messages = messages.reverse();
  return response.json({ messages, hasMore: messages.length === limit });
}

export async function sendTextMessage(request, response) {
  const conversation = await memberConversation(request.params.id, request.authUser._id, { activeOnly: true });
  if (!conversation) return response.status(404).json({ error: "ConversationUnavailable", message: "This conversation is unavailable or closed." });
  const content = typeof request.body?.content === "string" ? request.body.content.trim() : "";
  if (!content || content.length > 5000) return response.status(400).json({ error: "InvalidMessage", message: "Write a message of 1 to 5,000 characters." });
  const message = await createMessage({ conversation, senderId: request.authUser._id, messageType: "Text", content });
  return response.status(201).json({ message });
}

export async function sendImageMessage(request, response) {
  const conversation = request.chatConversation || await memberConversation(request.params.id, request.authUser._id, { activeOnly: true });
  if (!conversation) {
    if (request.uploadedChatImage) await deleteCloudinaryImages([request.uploadedChatImage]);
    return response.status(404).json({ error: "ConversationUnavailable", message: "This conversation is unavailable or closed." });
  }
  if (!request.uploadedChatImage) return response.status(400).json({ error: "ImageRequired", message: "Choose an image to send." });
  const message = await createMessage({ conversation, senderId: request.authUser._id, messageType: "Image", content: request.uploadedChatImage.url });
  return response.status(201).json({ message });
}

export async function deleteMessage(request, response) {
  if (!validId(request.params.id)) return response.status(404).json({ error: "MessageNotFound", message: "Message not found." });
  const message = await Message.findById(request.params.id);
  if (!message || !message.senderId || String(message.senderId) !== String(request.authUser._id)) {
    return response.status(404).json({ error: "MessageNotFound", message: "Message not found." });
  }
  if (!message.isDeleted) {
    message.isDeleted = true;
    message.deletedAt = new Date();
    message.content = "This message was deleted";
    await message.save();
  }
  const conversation = await Conversation.findById(message.conversationId).select("buyerId sellerId lastMessage lastMessageAt");
  const payload = message.toObject();
  if (conversation) {
    emitToConversation([conversation.buyerId, conversation.sellerId], "messageUpdated", { message: payload });
    const latestMessage = await Message.findOne({ conversationId: conversation._id }).sort({ sentAt: -1, _id: -1 }).select("_id").lean();
    if (String(latestMessage?._id) === String(message._id)) {
      conversation.lastMessage = "This message was deleted";
      conversation.lastMessageAt = message.sentAt;
      await conversation.save();
      emitToConversation([conversation.buyerId, conversation.sellerId], "conversationUpdated", { conversationId: String(conversation._id) });
    }
  }
  return response.json({ message: payload });
}
