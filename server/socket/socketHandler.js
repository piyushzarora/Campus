import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import User from "../models/User.js";
import { verifyAccessToken } from "../utils/authTokens.js";
import { createMessage } from "../services/chat.js";
import { addSocket, isOnline, removeSocket } from "./presence.js";
import { emitToUser, setSocketServer } from "./hub.js";

async function broadcastPresence(userId, online, io) {
  const conversations = await Conversation.find({
    $or: [{ buyerId: userId }, { sellerId: userId }],
  }).select("buyerId sellerId").lean();
  const peers = new Set();
  for (const conversation of conversations) {
    peers.add(String(conversation.buyerId) === String(userId) ? String(conversation.sellerId) : String(conversation.buyerId));
  }
  const user = await User.findById(userId).select("lastSeenAt").lean();
  for (const peerId of peers) emitToUser(peerId, "userStatus", { userId: String(userId), online, lastSeenAt: user?.lastSeenAt || null });
  io.to(String(userId)).emit("userStatus", { userId: String(userId), online, lastSeenAt: user?.lastSeenAt || null });
}

export function configureSocket(io) {
  setSocketServer(io);
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const claims = verifyAccessToken(token);
      if (claims.typ !== "access" || !claims.sub || !mongoose.Types.ObjectId.isValid(claims.sub)) {
        return next(new Error("Authentication required"));
      }
      const user = await User.findById(claims.sub).select("accountStatus").lean();
      if (!user || user.accountStatus !== "Active") return next(new Error("Account unavailable"));
      socket.data.userId = String(user._id);
      return next();
    } catch {
      return next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId;
    socket.join(userId);
    const becameOnline = addSocket(userId, socket.id);
    (async () => {
      if (becameOnline) {
        await User.updateOne({ _id: userId }, { $set: { lastSeenAt: new Date() } });
        await broadcastPresence(userId, true, io);
      }
      const peerConversations = await Conversation.find({ $or: [{ buyerId: userId }, { sellerId: userId }] }).select("buyerId sellerId").lean();
      const peerIds = new Set(peerConversations.map((conversation) => String(conversation.buyerId) === userId ? String(conversation.sellerId) : String(conversation.buyerId)));
      const peers = await User.find({ _id: { $in: [...peerIds] } }).select("lastSeenAt").lean();
      const lastSeenById = new Map(peers.map((peer) => [String(peer._id), peer.lastSeenAt]));
      for (const peerId of peerIds) socket.emit("userStatus", { userId: peerId, online: isOnline(peerId), lastSeenAt: lastSeenById.get(peerId) || null });
    })().catch((error) => console.error("Could not initialize chat presence:", error.message));

    socket.on("joinConversation", async ({ conversationId } = {}, acknowledge = () => {}) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(conversationId)) return acknowledge({ error: "Invalid conversation." });
        const conversation = await Conversation.findOne({ _id: conversationId, $or: [{ buyerId: userId }, { sellerId: userId }] }).select("_id");
        if (!conversation) return acknowledge({ error: "Conversation not found." });
        socket.join(`conversation:${conversationId}`);
        acknowledge({ joined: true });
      } catch {
        acknowledge({ error: "Conversation could not be joined." });
      }
    });

    socket.on("sendMessage", async (input = {}, acknowledge = () => {}) => {
      try {
        if (!mongoose.Types.ObjectId.isValid(input.conversationId)) return acknowledge({ error: "Conversation not found." });
        const content = typeof input.content === "string" ? input.content.trim() : "";
        if (!content || content.length > 5000 || input.messageType && input.messageType !== "Text") {
          return acknowledge({ error: "Write a message of 1 to 5,000 characters." });
        }
        const conversation = await Conversation.findOne({ _id: input.conversationId, status: "Active", $or: [{ buyerId: userId }, { sellerId: userId }] });
        if (!conversation) return acknowledge({ error: "This conversation is unavailable or closed." });
        const message = await createMessage({ conversation, senderId: userId, messageType: "Text", content });
        acknowledge({ message });
      } catch {
        acknowledge({ error: "Your message could not be sent. Please try again." });
      }
    });

    socket.on("typing", async ({ conversationId } = {}) => {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) return;
      try {
        const member = await Conversation.exists({ _id: conversationId, status: "Active", $or: [{ buyerId: userId }, { sellerId: userId }] });
        if (member) socket.to(`conversation:${conversationId}`).emit("typing", { conversationId, userId });
      } catch { /* Presence hints are best effort. */ }
    });
    socket.on("stopTyping", async ({ conversationId } = {}) => {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) return;
      try {
        const member = await Conversation.exists({ _id: conversationId, status: "Active", $or: [{ buyerId: userId }, { sellerId: userId }] });
        if (member) socket.to(`conversation:${conversationId}`).emit("stopTyping", { conversationId, userId });
      } catch { /* Presence hints are best effort. */ }
    });

    socket.on("disconnect", async () => {
      const wentOffline = removeSocket(userId, socket.id);
      if (wentOffline) {
        try {
          const lastSeenAt = new Date();
          await User.updateOne({ _id: userId }, { $set: { lastSeenAt } });
          await broadcastPresence(userId, false, io);
        } catch (error) {
          console.error("Could not update offline status:", error.message);
        }
      }
    });
  });
}
