import Conversation from "../models/Conversation.js";
import Favourite from "../models/Favourite.js";
import Message from "../models/Message.js";
import Product from "../models/Product.js";
import User from "../models/User.js";

const lookbackMs = 30 * 24 * 60 * 60 * 1000;

function makeNotification({ id, type, title, body, createdAt, href, readAt }) {
  return { id, type, title, body, createdAt, href, unread: !readAt || new Date(createdAt) > new Date(readAt) };
}

export async function listNotifications(request, response) {
  const userId = request.authUser._id;
  const user = await User.findById(userId).select("verificationStatus verifiedAt updatedAt +verificationNote +notificationsReadAt +moderationNote +moderationNoticeAt").lean();
  const readAt = user?.notificationsReadAt || null;
  const since = new Date(Date.now() - lookbackMs);
  const conversations = await Conversation.find({ $or: [{ buyerId: userId }, { sellerId: userId }] })
    .populate("productId", "title")
    .populate("buyerId", "name")
    .populate("sellerId", "name")
    .lean();
  const conversationsById = new Map(conversations.map((conversation) => [String(conversation._id), conversation]));
  const conversationIds = conversations.map(({ _id }) => _id);
  const recentMessages = conversationIds.length ? await Message.find({
    conversationId: { $in: conversationIds },
    sentAt: { $gte: since },
    senderId: { $ne: userId },
  }).sort({ sentAt: -1 }).limit(100).populate("senderId", "name").lean() : [];

  const notifications = recentMessages.map((message) => {
    const conversation = conversationsById.get(String(message.conversationId));
    if (!conversation) return null;
    const product = conversation.productId;
    const itemTitle = product?.title || "a campus listing";
    const isSeller = String(conversation.sellerId?._id) === String(userId);
    const senderName = message.senderId?.name || "A campus member";
    if (message.messageType === "System") {
      const content = message.content || "";
      let text = content;
      let type = "activity";
      if (/reserved/i.test(content)) { type = "reservation"; text = isSeller ? `You reserved ${itemTitle} for a buyer.` : `The seller reserved ${itemTitle} for you.`; }
      else if (/cancel|expired|available again|ended/i.test(content)) { type = "reservation"; text = `Reservation for ${itemTitle} was updated.`; }
      else if (/sold/i.test(content)) { type = "sold"; text = `${itemTitle} has been marked sold.`; }
      else if (/archived|removed/i.test(content)) { type = "listing"; text = `${itemTitle} is no longer available.`; }
      return makeNotification({ id: String(message._id), type, title: text, body: "Listing update", createdAt: message.sentAt, href: `/chat/${conversation._id}`, readAt });
    }
    return makeNotification({
      id: String(message._id),
      type: "message",
      title: isSeller ? `${senderName} is interested in your ${itemTitle}.` : `${senderName} sent you a message about ${itemTitle}.`,
      body: message.messageType === "Image" ? "📷 Photo" : message.content,
      createdAt: message.sentAt,
      href: `/chat/${conversation._id}`,
      readAt,
    });
  }).filter(Boolean);

  const favourites = await Favourite.find({ userId }).sort({ createdAt: -1 }).limit(200).lean();
  const products = favourites.length ? await Product.find({ _id: { $in: favourites.map(({ productId }) => productId) } })
    .select("title price listingType productStatus soldAt priceUpdatedAt")
    .lean() : [];
  const productsById = new Map(products.map((product) => [String(product._id), product]));
  for (const favourite of favourites) {
    const product = productsById.get(String(favourite.productId));
    if (!product) continue;
    if (product.soldAt && product.soldAt >= favourite.createdAt && product.soldAt >= since) {
      notifications.push(makeNotification({ id: `fav-sold-${product._id}`, type: "sold", title: `${product.title} you saved has been sold.`, body: "A favourite found a new home.", createdAt: product.soldAt, href: `/product/${product._id}`, readAt }));
    }
    if (product.priceUpdatedAt && product.priceUpdatedAt >= favourite.createdAt && product.priceUpdatedAt >= since) {
      notifications.push(makeNotification({ id: `fav-price-${product._id}`, type: "price", title: `${product.title} you saved has a new price.`, body: `Now ${new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(product.price || 0)}`, createdAt: product.priceUpdatedAt, href: `/product/${product._id}`, readAt }));
    }
  }

  if (user?.verificationStatus === "Verified" && user.verifiedAt && user.verifiedAt >= since) {
    notifications.push(makeNotification({ id: "verification-approved", type: "verification", title: "Your account has been verified!", body: "You can now publish listings.", createdAt: user.verifiedAt, href: "/profile", readAt }));
  } else if (user?.verificationStatus === "Rejected" && user.updatedAt >= since) {
    notifications.push(makeNotification({ id: "verification-rejected", type: "verification", title: "Verification was not approved.", body: user.verificationNote || "You can update your profile and contact support.", createdAt: user.updatedAt, href: "/profile", readAt }));
  }
  if (user?.moderationNoticeAt && user.moderationNoticeAt >= since) {
    notifications.push(makeNotification({ id: `moderation-${user.moderationNoticeAt.getTime()}`, type: "moderation", title: "A CAMPUS team member reviewed a report involving your account or listing.", body: user.moderationNote || "Please review the marketplace guidelines.", createdAt: user.moderationNoticeAt, href: "/profile", readAt }));
  }

  notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const limited = notifications.slice(0, 60);
  return response.json({ notifications: limited, unreadCount: limited.filter((notification) => notification.unread).length });
}

export async function markNotificationsRead(request, response) {
  const readAt = new Date();
  await User.updateOne({ _id: request.authUser._id }, { $set: { notificationsReadAt: readAt } });
  return response.json({ readAt });
}
