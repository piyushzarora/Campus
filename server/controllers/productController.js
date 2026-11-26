import mongoose from "mongoose";
import Category from "../models/Category.js";
import Conversation from "../models/Conversation.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { claimActiveListingSlot, MAX_ACTIVE_LISTINGS, releaseActiveListingSlot } from "../middleware/listingCap.js";
import { deleteCloudinaryImages } from "../middleware/upload.js";
import { parseProductFilters, runProductQuery } from "../utils/productQuery.js";
import { createProductSystemMessages } from "../services/chat.js";

const publicSellerFields = "name profileImage department course academicStatus verificationStatus lastSeenAt";
const conditions = ["New", "Like New", "Good", "Fair"];

function textField(value, label, maxLength, required = true) {
  if (typeof value !== "string") {
    if (!required && value === undefined) return "";
    throw Object.assign(new Error(`${label} must be text.`), { statusCode: 400 });
  }
  const result = value.trim();
  if (required && !result) throw Object.assign(new Error(`${label} is required.`), { statusCode: 400 });
  if (result.length > maxLength) throw Object.assign(new Error(`${label} must be ${maxLength} characters or fewer.`), { statusCode: 400 });
  return result;
}

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function validateCategory(categoryId, subcategoryId) {
  if (!isValidId(categoryId) || !isValidId(subcategoryId)) {
    throw Object.assign(new Error("Choose a valid category and subcategory."), { statusCode: 400 });
  }
  const category = await Category.findOne({ _id: categoryId, isActive: true }).select("subcategories");
  if (!category || !category.subcategories.some((subcategory) => subcategory._id.equals(subcategoryId))) {
    throw Object.assign(new Error("That subcategory does not belong to the selected category."), { statusCode: 400 });
  }
  return category;
}

function parseListingType(value) {
  if (!["Sell", "Donate"].includes(value)) {
    throw Object.assign(new Error("Listing type must be Sell or Donate."), { statusCode: 400 });
  }
  return value;
}

function parsePrice(value, listingType) {
  const price = listingType === "Donate" ? 0 : Number(value);
  if (!Number.isFinite(price) || (listingType === "Sell" && price < 1) || price > 10_000_000) {
    throw Object.assign(new Error("Enter a selling price of at least ₹1."), { statusCode: 400 });
  }
  return price;
}

function safeExistingImages(rawValue) {
  if (rawValue === undefined) return undefined;
  let urls;
  try {
    urls = typeof rawValue === "string" ? JSON.parse(rawValue) : rawValue;
  } catch {
    throw Object.assign(new Error("Existing listing images were not valid."), { statusCode: 400 });
  }
  if (!Array.isArray(urls) || urls.some((url) => typeof url !== "string" || url.length > 2048)) {
    throw Object.assign(new Error("Existing listing images were not valid."), { statusCode: 400 });
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (urls.some((url) => !cloudName || !url.startsWith(`https://res.cloudinary.com/${cloudName}/image/upload/`))) {
    throw Object.assign(new Error("Only this listing’s Cloudinary images can be kept."), { statusCode: 400 });
  }
  return urls;
}

function sendError(response, error, genericMessage) {
  if (error.statusCode === 400) {
    return response.status(400).json({ error: "InvalidListing", message: error.message });
  }
  console.error(`${genericMessage}:`, error);
  return response.status(500).json({ error: "RequestFailed", message: genericMessage });
}

export async function listProducts(request, response) {
  try {
    const parsed = parseProductFilters(request.query);
    return response.json(await runProductQuery(parsed, { publicSellerFields }));
  } catch (error) {
    if (error.statusCode === 400) return response.status(400).json({ error: "InvalidFilters", message: error.message });
    return sendError(response, error, "Products could not be loaded.");
  }
}

export async function getProduct(request, response) {
  if (!isValidId(request.params.id)) {
    return response.status(404).json({ error: "ProductNotFound", message: "This listing is no longer available." });
  }
  const product = await Product.findOne({ _id: request.params.id, isDeleted: false })
    .populate("sellerId", publicSellerFields)
    .populate("categoryId", "name icon")
    .lean();
  if (!product) return response.status(404).json({ error: "ProductNotFound", message: "This listing is no longer available." });
  if (!await User.exists({ _id: product.sellerId?._id || product.sellerId, accountStatus: "Active" })) {
    return response.status(404).json({ error: "ProductNotFound", message: "This listing is no longer available." });
  }
  await Product.updateOne({ _id: product._id }, { $inc: { viewsCount: 1 } });
  product.viewsCount += 1;
  return response.json({ product });
}

export async function createProduct(request, response) {
  const uploadedImages = request.uploadedImages || [];
  let slotClaimed = false;
  try {
    const listingType = parseListingType(request.body.listingType);
    const title = textField(request.body.title, "Title", 100);
    const description = textField(request.body.description, "Description", 1000);
    const condition = request.body.condition;
    if (!conditions.includes(condition)) throw Object.assign(new Error("Choose an item condition."), { statusCode: 400 });
    await validateCategory(request.body.categoryId, request.body.subcategoryId);
    if (uploadedImages.length < 1 || uploadedImages.length > 5) {
      throw Object.assign(new Error("Add between 1 and 5 images."), { statusCode: 400 });
    }
    const price = parsePrice(request.body.price, listingType);

    const claim = await claimActiveListingSlot(request.authUser._id);
    slotClaimed = claim.modifiedCount === 1;
    if (!slotClaimed) {
      await deleteCloudinaryImages(uploadedImages);
      return response.status(409).json({
        error: "ListingLimitReached",
        message: "You've reached the maximum of 20 active listings. Archive or delete some listings to create new ones.",
        limit: MAX_ACTIVE_LISTINGS,
      });
    }

    const product = await Product.create({
      sellerId: request.authUser._id,
      title,
      description,
      listingType,
      categoryId: request.body.categoryId,
      subcategoryId: request.body.subcategoryId,
      images: uploadedImages.map(({ url }) => url),
      price,
      condition,
    });
    const hydrated = await Product.findById(product._id)
      .populate("sellerId", publicSellerFields)
      .populate("categoryId", "name icon");
    return response.status(201).json({ product: hydrated });
  } catch (error) {
    if (slotClaimed) await releaseActiveListingSlot(request.authUser._id);
    await deleteCloudinaryImages(uploadedImages);
    return sendError(response, error, "Your listing could not be published.");
  }
}

export async function updateProduct(request, response) {
  const uploadedImages = request.uploadedImages || [];
  try {
    if (!isValidId(request.params.id)) return response.status(404).json({ error: "ProductNotFound", message: "Listing not found." });
    const product = await Product.findOne({ _id: request.params.id, sellerId: request.authUser._id, isDeleted: false });
    if (!product) return response.status(404).json({ error: "ProductNotFound", message: "Listing not found." });

    const fields = request.body;
    if (fields.listingType && fields.listingType !== product.listingType) {
      throw Object.assign(new Error("Listing type cannot be changed after publishing."), { statusCode: 400 });
    }
    if (fields.title !== undefined) product.title = textField(fields.title, "Title", 100);
    if (fields.description !== undefined) product.description = textField(fields.description, "Description", 1000);
    if (fields.condition !== undefined) {
      if (!conditions.includes(fields.condition)) throw Object.assign(new Error("Choose an item condition."), { statusCode: 400 });
      product.condition = fields.condition;
    }
    if (fields.categoryId !== undefined || fields.subcategoryId !== undefined) {
      const categoryId = fields.categoryId || product.categoryId;
      const subcategoryId = fields.subcategoryId || product.subcategoryId;
      await validateCategory(categoryId, subcategoryId);
      product.categoryId = categoryId;
      product.subcategoryId = subcategoryId;
    }
    if (fields.price !== undefined) {
      const updatedPrice = parsePrice(fields.price, product.listingType);
      if (updatedPrice !== product.price) product.priceUpdatedAt = new Date();
      product.price = updatedPrice;
    }

    const keptImages = safeExistingImages(fields.existingImages) ?? product.images;
    const images = [...keptImages, ...uploadedImages.map(({ url }) => url)];
    if (images.length < 1 || images.length > 5) throw Object.assign(new Error("A listing must have between 1 and 5 images."), { statusCode: 400 });
    product.images = images;
    await product.save();
    const hydrated = await Product.findById(product._id)
      .populate("sellerId", publicSellerFields)
      .populate("categoryId", "name icon");
    return response.json({ product: hydrated });
  } catch (error) {
    await deleteCloudinaryImages(uploadedImages);
    return sendError(response, error, "Your listing could not be updated.");
  }
}

export async function changeProductStatus(request, response) {
  let slotClaimed = false;
  let productSaved = false;
  try {
    if (!isValidId(request.params.id)) return response.status(404).json({ error: "ProductNotFound", message: "Listing not found." });
    const product = await Product.findOne({ _id: request.params.id, sellerId: request.authUser._id, isDeleted: false });
    if (!product) return response.status(404).json({ error: "ProductNotFound", message: "Listing not found." });
    if (product.isArchived) return response.status(409).json({ error: "ListingArchived", message: "Unarchive this listing before changing its status." });

    const nextStatus = request.body.status;
    if (!["Available", "Reserved", "Sold"].includes(nextStatus)) {
      return response.status(400).json({ error: "InvalidStatus", message: "Choose Available, Reserved, or Sold." });
    }
    let conversation = null;
    let buyerId = null;
    if (nextStatus === "Reserved") {
      if (product.productStatus !== "Available") {
        return response.status(409).json({ error: "InvalidReservationTransition", message: "Cancel the current reservation before choosing another buyer." });
      }
      buyerId = request.body.buyerId;
      if (!isValidId(buyerId)) return response.status(400).json({ error: "BuyerRequired", message: "Choose a buyer to reserve this listing for." });
      conversation = await Conversation.findOne({
        productId: product._id,
        sellerId: product.sellerId,
        buyerId,
        status: "Active",
      });
      if (!conversation) return response.status(400).json({ error: "ConversationRequired", message: "Choose a buyer from an active conversation about this listing." });
    }
    if (nextStatus === "Sold") {
      buyerId = request.body.buyerId;
      if (!isValidId(buyerId)) return response.status(400).json({ error: "BuyerRequired", message: "Choose the buyer from an active conversation about this listing." });
      conversation = await Conversation.findOne({ productId: product._id, sellerId: product.sellerId, buyerId, status: "Active" });
      if (!conversation) return response.status(400).json({ error: "ConversationRequired", message: "Choose the buyer from an active conversation about this listing." });
    }

    const wasActive = !product.isArchived && !product.isDeleted && product.productStatus !== "Sold";
    const willBeActive = nextStatus !== "Sold";
    if (!wasActive && willBeActive) {
      const claim = await claimActiveListingSlot(product.sellerId);
      if (claim.modifiedCount !== 1) {
        return response.status(409).json({ error: "ListingLimitReached", message: "You've reached the maximum of 20 active listings. Archive or delete some listings to create new ones.", limit: MAX_ACTIVE_LISTINGS });
      }
      slotClaimed = true;
    }

    const oldStatus = product.productStatus;
    const previouslyReservedBuyer = product.reservedBuyerId;
    if (oldStatus === "Reserved" && nextStatus === "Available" && previouslyReservedBuyer) {
      conversation = await Conversation.findOne({ productId: product._id, sellerId: product.sellerId, buyerId: previouslyReservedBuyer });
    }
    product.productStatus = nextStatus;
    if (nextStatus === "Reserved") {
      product.reservedBuyerId = buyerId;
      product.reservedAt = new Date();
      product.reservationExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    } else {
      product.reservedBuyerId = null;
      product.reservedAt = null;
      product.reservationExpiresAt = null;
    }
    if (nextStatus === "Sold") {
      product.soldAt = new Date();
      product.soldToBuyerId = buyerId;
    } else {
      product.soldAt = null;
      product.soldToBuyerId = null;
    }
    await product.save();
    productSaved = true;

    if ((oldStatus !== "Sold" && nextStatus === "Sold") || (oldStatus === "Sold" && nextStatus !== "Sold")) {
      const completedField = product.listingType === "Donate" ? "totalDonatedCount" : "totalSoldCount";
      try {
        if (nextStatus === "Sold") {
          await User.updateOne({ _id: product.sellerId }, { $inc: { [completedField]: 1 } });
        } else {
          await User.updateOne(
            { _id: product.sellerId, [completedField]: { $gt: 0 } },
            { $inc: { [completedField]: -1 } },
          );
        }
      } catch (counterError) {
        console.error("Could not update a seller's completed listing count:", counterError.message);
      }
    }

    if (wasActive && !willBeActive) await releaseActiveListingSlot(product.sellerId);
    try {
      if (nextStatus === "Reserved") {
        const buyer = await User.findById(buyerId).select("name").lean();
        await createProductSystemMessages(product._id, `🟡 This item has been reserved for ${buyer?.name || "you"}.`, { conversationId: conversation?._id });
      } else if (oldStatus === "Reserved" && nextStatus === "Available") {
        await createProductSystemMessages(product._id, "🔄 The reservation was cancelled. This item is available again.", { conversationId: conversation?._id });
      } else if (nextStatus === "Sold") {
        if (oldStatus === "Reserved" && previouslyReservedBuyer && String(previouslyReservedBuyer) !== String(buyerId)) {
          await createProductSystemMessages(product._id, "🔄 The reservation ended because this item was sold to another buyer.", { buyerId: previouslyReservedBuyer });
        }
        await createProductSystemMessages(product._id, "🔴 This item has been marked as Sold.", { conversationId: conversation?._id });
      } else if (oldStatus === "Sold" && nextStatus !== "Sold") {
        await createProductSystemMessages(product._id, "🔄 This item is available again.");
      }
    } catch (messageError) {
      console.error("Could not add a listing status message:", messageError.message);
    }

    const hydrated = await Product.findById(product._id).populate("sellerId", publicSellerFields).populate("categoryId", "name icon");
    return response.json({ product: hydrated });
  } catch (error) {
    if (slotClaimed && !productSaved) await releaseActiveListingSlot(request.authUser._id);
    return sendError(response, error, "The listing status could not be changed.");
  }
}

async function removeListing(request, response, { archive }) {
  try {
    if (!isValidId(request.params.id)) return response.status(404).json({ error: "ProductNotFound", message: "Listing not found." });
    const product = await Product.findOne({ _id: request.params.id, sellerId: request.authUser._id, isDeleted: false });
    if (!product) return response.status(404).json({ error: "ProductNotFound", message: "Listing not found." });
    const wasActive = !product.isArchived && product.productStatus !== "Sold";
    if (archive) {
      product.isArchived = true;
      product.archivedAt = new Date();
    } else {
      product.isDeleted = true;
      product.deletedAt = new Date();
    }
    await product.save();
    if (wasActive) await releaseActiveListingSlot(product.sellerId);
    try {
      await createProductSystemMessages(
        product._id,
        archive ? "📦 This item has been archived by the seller." : "📦 This listing has been removed by the seller.",
      );
    } catch (messageError) {
      console.error("Could not add a listing removal message:", messageError.message);
    }
    return response.json({ message: archive ? "Listing archived." : "Listing removed." });
  } catch (error) {
    return sendError(response, error, "The listing could not be removed.");
  }
}

export function archiveProduct(request, response) {
  return removeListing(request, response, { archive: true });
}

export function softDeleteProduct(request, response) {
  return removeListing(request, response, { archive: false });
}

export async function searchProducts(request, response) {
  try {
    const parsed = parseProductFilters(request.query, { allowTextSearch: true });
    return response.json(await runProductQuery(parsed, { publicSellerFields }));
  } catch (error) {
    if (error.statusCode === 400) return response.status(400).json({ error: "InvalidFilters", message: error.message });
    return sendError(response, error, "Search could not be completed.");
  }
}
