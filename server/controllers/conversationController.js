import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { isOnline } from "../socket/presence.js";
import { emitToUser } from "../socket/hub.js";

const peerFields = "name profileImage department course academicStatus verificationStatus lastSeenAt";
const productFields = "title listingType price images productStatus isArchived isDeleted";

function validId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function peerOf(conversation, userId) {
  return String(conversation.buyerId?._id || conversation.buyerId) === String(userId)
    ? conversation.sellerId
    : conversation.buyerId;
}

export async function listConversations(request, response) {
  const userId = request.authUser._id;
  const conversations = await Conversation.find({ $or: [{ buyerId: userId }, { sellerId: userId }] })
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .populate("buyerId", peerFields)
    .populate("sellerId", peerFields)
    .populate("productId", productFields)
    .lean();
  const items = await Promise.all(conversations.map(async (conversation) => {
    const isBuyer = String(conversation.buyerId._id) === String(userId);
    const lastReadAt = isBuyer ? conversation.buyerLastReadAt : conversation.sellerLastReadAt;
    const unreadCount = await Message.countDocuments({
      conversationId: conversation._id,
      sentAt: lastReadAt ? { $gt: lastReadAt } : { $exists: true },
      senderId: { $ne: userId },
    });
    const peer = peerOf(conversation, userId);
    return { ...conversation, peer: peer ? { ...peer, online: isOnline(peer._id) } : null, unreadCount };
  }));
  return response.json({ conversations: items, unreadCount: items.reduce((total, item) => total + item.unreadCount, 0) });
}

export async function createOrGetConversation(request, response) {
  const { productId } = request.body || {};
  if (!validId(productId)) return response.status(404).json({ error: "ProductNotFound", message: "This listing is no longer available." });
  const product = await Product.findOne({ _id: productId, isDeleted: false, isArchived: false })
    .select("sellerId productStatus");
  if (!product || product.productStatus === "Sold") {
    return response.status(409).json({ error: "ListingUnavailable", message: "This listing is no longer accepting enquiries." });
  }
  if (String(product.sellerId) === String(request.authUser._id)) {
    return response.status(400).json({ error: "OwnListing", message: "You cannot start a conversation about your own listing." });
  }
  if (!await User.exists({ _id: product.sellerId, accountStatus: "Active" })) {
    return response.status(409).json({ error: "SellerUnavailable", message: "This seller is currently unavailable." });
  }
  let conversation;
  try {
    conversation = await Conversation.findOneAndUpdate(
      { productId: product._id, sellerId: product.sellerId, buyerId: request.authUser._id },
      { $setOnInsert: { productId: product._id, sellerId: product.sellerId, buyerId: request.authUser._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    conversation = await Conversation.findOne({ productId: product._id, sellerId: product.sellerId, buyerId: request.authUser._id });
  }
  return response.status(200).json({ conversation });
}

export async function getConversation(request, response) {
  if (!validId(request.params.id)) return response.status(404).json({ error: "ConversationNotFound", message: "Conversation not found." });
  const userId = request.authUser._id;
  const conversation = await Conversation.findOne({ _id: request.params.id, $or: [{ buyerId: userId }, { sellerId: userId }] })
    .populate("buyerId", peerFields)
    .populate("sellerId", peerFields)
    .populate("productId", productFields)
    .lean();
  if (!conversation) return response.status(404).json({ error: "ConversationNotFound", message: "Conversation not found." });
  const peer = peerOf(conversation, userId);
  const lastSeenAt = peer?.lastSeenAt || null;
  return response.json({ conversation: { ...conversation, peer: peer ? { ...peer, online: isOnline(peer._id) } : null, lastSeenAt } });
}

export async function markConversationRead(request, response) {
  if (!validId(request.params.id)) return response.status(404).json({ error: "ConversationNotFound", message: "Conversation not found." });
  const userId = request.authUser._id;
  const conversation = await Conversation.findOne({ _id: request.params.id, $or: [{ buyerId: userId }, { sellerId: userId }] });
  if (!conversation) return response.status(404).json({ error: "ConversationNotFound", message: "Conversation not found." });
  const readAt = new Date();
  const isBuyer = String(conversation.buyerId) === String(userId);
  if (isBuyer) conversation.buyerLastReadAt = readAt;
  else conversation.sellerLastReadAt = readAt;
  await conversation.save();
  const peerId = isBuyer ? conversation.sellerId : conversation.buyerId;
  emitToUser(peerId, "conversationRead", { conversationId: String(conversation._id), userId: String(userId), readAt });
  return response.json({ readAt });
}

export async function closeConversation(request, response) {
  if (!validId(request.params.id)) return response.status(404).json({ error: "ConversationNotFound", message: "Conversation not found." });
  const conversation = await Conversation.findOneAndUpdate(
    { _id: request.params.id, $or: [{ buyerId: request.authUser._id }, { sellerId: request.authUser._id }] },
    { $set: { status: "Closed" } },
    { new: true },
  );
  if (!conversation) return response.status(404).json({ error: "ConversationNotFound", message: "Conversation not found." });
  emitToUser(conversation.buyerId, "conversationClosed", { conversationId: String(conversation._id) });
  emitToUser(conversation.sellerId, "conversationClosed", { conversationId: String(conversation._id) });
  return response.json({ conversation });
}
