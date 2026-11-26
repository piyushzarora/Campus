import mongoose from "mongoose";
import Favourite from "../models/Favourite.js";
import Product from "../models/Product.js";

const productFields = "sellerId title description listingType categoryId subcategoryId images price condition productStatus isArchived isDeleted viewsCount createdAt";
const sellerFields = "name profileImage department course academicStatus verificationStatus lastSeenAt";

export async function getFavourites(request, response) {
  if (request.query.idsOnly === "true") {
    const favourites = await Favourite.find({ userId: request.authUser._id }).select("productId").lean();
    return response.json({ productIds: favourites.map(({ productId }) => String(productId)) });
  }

  const favourites = await Favourite.find({ userId: request.authUser._id }).sort({ createdAt: -1 }).lean();
  const productIds = favourites.map(({ productId }) => productId);
  const products = await Product.find({ _id: { $in: productIds } })
    .select(productFields)
    .populate("sellerId", sellerFields)
    .populate("categoryId", "name icon")
    .lean();
  const productsById = new Map(products.map((product) => [String(product._id), product]));

  return response.json({ favourites: favourites.map((favourite) => {
    const product = productsById.get(String(favourite.productId));
    if (!product) {
      return {
        _id: favourite._id,
        createdAt: favourite.createdAt,
        product: {
          _id: String(favourite.productId),
          title: "Unavailable listing",
          images: [],
          productStatus: "Unavailable",
          isUnavailable: true,
        },
      };
    }
    const isUnavailable = product.isDeleted || product.isArchived;
    return {
      _id: favourite._id,
      createdAt: favourite.createdAt,
      product: {
        ...product,
        productStatus: isUnavailable ? "Unavailable" : product.productStatus,
        isUnavailable,
      },
    };
  }) });
}

export async function addFavourite(request, response) {
  const { productId } = request.params;
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return response.status(404).json({ error: "ProductNotFound", message: "This listing is no longer available." });
  }
  const product = await Product.findOne({ _id: productId, isDeleted: false, isArchived: false }).select("_id");
  if (!product) return response.status(404).json({ error: "ProductNotFound", message: "This listing is no longer available." });

  try {
    const favourite = await Favourite.findOneAndUpdate(
      { userId: request.authUser._id, productId: product._id },
      { $setOnInsert: { userId: request.authUser._id, productId: product._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return response.status(200).json({ favourited: true, favouriteId: favourite._id });
  } catch (error) {
    if (error?.code === 11000) return response.json({ favourited: true });
    throw error;
  }
}

export async function removeFavourite(request, response) {
  const { productId } = request.params;
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return response.status(204).end();
  }
  await Favourite.deleteOne({ userId: request.authUser._id, productId });
  return response.status(204).end();
}
