import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { emitToConversation } from "../socket/hub.js";

export async function createMessage({ conversation, senderId = null, messageType = "System", content }) {
  const message = await Message.create({
    conversationId: conversation._id,
    senderId,
    messageType,
    content,
  });
  conversation.lastMessage = messageType === "Image" ? "📷 Photo" : content.slice(0, 500);
  conversation.lastMessageAt = message.sentAt;
  await conversation.save();
  const payload = message.toObject();
  emitToConversation([conversation.buyerId, conversation.sellerId], "newMessage", {
    conversationId: String(conversation._id),
    message: payload,
    lastMessage: conversation.lastMessage,
    lastMessageAt: conversation.lastMessageAt,
  });
  return payload;
}

export async function createProductSystemMessages(productId, content, { conversationId, buyerId } = {}) {
  const query = { productId };
  if (conversationId) query._id = conversationId;
  if (buyerId) query.buyerId = buyerId;
  const conversations = await Conversation.find(query);
  const messages = [];
  for (const conversation of conversations) {
    messages.push(await createMessage({ conversation, content }));
  }
  return messages;
}
