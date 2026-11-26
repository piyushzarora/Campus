import mongoose from "mongoose";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import User from "../models/User.js";

const allowedConditions = new Set(["New", "Like New", "Good", "Fair"]);
const sortOptions = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  most_viewed: { viewsCount: -1, createdAt: -1 },
};

function parseNonNegativeNumber(value, label) {
  if (value === undefined || value === "") return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw Object.assign(new Error(`${label} must be zero or greater.`), { statusCode: 400 });
  }
  return parsed;
}

export function parseProductFilters(query, { allowTextSearch = false } = {}) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  if (!Number.isInteger(page) || page < 1) {
    throw Object.assign(new Error("Page must be a positive whole number."), { statusCode: 400 });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 40) {
    throw Object.assign(new Error("Page size must be between 1 and 40."), { statusCode: 400 });
  }

  const rawCategory = typeof query.categoryId === "string" ? query.categoryId : query.category;
  const category = typeof rawCategory === "string" ? rawCategory.trim() : "";
  let categoryId;
  let categoryName;
  let listingType = query.listingType;
  if (category && category.toLowerCase() !== "all" && category.toLowerCase() !== "all finds") {
    if (category.toLowerCase() === "free items" || category.toLowerCase() === "free") {
      listingType = "Donate";
    } else if (mongoose.Types.ObjectId.isValid(category)) {
      categoryId = category;
    } else {
      categoryName = category.toLowerCase() === "hostel" ? "Hostel Essentials" : category;
    }
  }

  if (listingType && !["Sell", "Donate"].includes(listingType)) {
    throw Object.assign(new Error("Listing type must be Sell or Donate."), { statusCode: 400 });
  }
  if (query.subcategoryId && !mongoose.Types.ObjectId.isValid(query.subcategoryId)) {
    throw Object.assign(new Error("Choose a valid subcategory."), { statusCode: 400 });
  }
  const sellerType = query.sellerType ? String(query.sellerType) : undefined;
  if (sellerType && !["Student", "Alumni"].includes(sellerType)) {
    throw Object.assign(new Error("Seller type must be Student or Alumni."), { statusCode: 400 });
  }
  const verifiedOnly = query.verifiedOnly === true || query.verifiedOnly === "true";
  if (query.verifiedOnly !== undefined && ![true, false, "true", "false"].includes(query.verifiedOnly)) {
    throw Object.assign(new Error("verifiedOnly must be true or false."), { statusCode: 400 });
  }
  const rawConditions = query.condition ?? query.conditions;
  const conditions = rawConditions
    ? String(rawConditions).split(",").map((condition) => condition.trim()).filter(Boolean)
    : [];
  if (conditions.some((condition) => !allowedConditions.has(condition))) {
    throw Object.assign(new Error("One or more conditions are invalid."), { statusCode: 400 });
  }

  const minPrice = parseNonNegativeNumber(query.minPrice, "Minimum price");
  const maxPrice = parseNonNegativeNumber(query.maxPrice, "Maximum price");
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw Object.assign(new Error("Minimum price cannot exceed maximum price."), { statusCode: 400 });
  }
  const sort = query.sort || "newest";
  if (!Object.hasOwn(sortOptions, sort)) {
    throw Object.assign(new Error("Choose a valid sort order."), { statusCode: 400 });
  }

  const q = allowTextSearch && typeof query.q === "string" ? query.q.trim() : "";
  if (q.length > 100) throw Object.assign(new Error("Search terms must be 100 characters or fewer."), { statusCode: 400 });
  return {
    page,
    limit,
    categoryId,
    categoryName,
    subcategoryId: query.subcategoryId,
    listingType,
    sellerType,
    verifiedOnly,
    conditions,
    minPrice,
    maxPrice,
    sort,
    q,
  };
}

export async function runProductQuery(filters, { publicSellerFields }) {
  const query = { isDeleted: false, isArchived: false };
  if (filters.q) query.$text = { $search: filters.q };
  if (filters.categoryId) query.categoryId = filters.categoryId;
  if (filters.categoryName) {
    const category = await Category.findOne({ name: new RegExp(`^${escapeRegex(filters.categoryName)}$`, "i"), isActive: true }).select("_id");
    if (!category) return emptyPage(filters.page, filters.limit);
    query.categoryId = category._id;
  }
  if (filters.subcategoryId) query.subcategoryId = filters.subcategoryId;
  if (filters.listingType) query.listingType = filters.listingType;
  if (filters.conditions.length) query.condition = { $in: filters.conditions };
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    query.price = {};
    if (filters.minPrice !== undefined) query.price.$gte = filters.minPrice;
    if (filters.maxPrice !== undefined) query.price.$lte = filters.maxPrice;
  }

  const sellerQuery = { accountStatus: "Active" };
  if (filters.sellerType) sellerQuery.academicStatus = filters.sellerType;
  if (filters.verifiedOnly) sellerQuery.verificationStatus = "Verified";
  const sellers = await User.find(sellerQuery).select("_id").lean();
  if (!sellers.length) return emptyPage(filters.page, filters.limit);
  query.sellerId = { $in: sellers.map(({ _id }) => _id) };

  const skip = (filters.page - 1) * filters.limit;
  const [products, total] = await Promise.all([
    Product.find(query)
      .sort(sortOptions[filters.sort])
      .skip(skip)
      .limit(filters.limit)
      .populate("sellerId", publicSellerFields)
      .populate("categoryId", "name icon")
      .lean(),
    Product.countDocuments(query),
  ]);
  return {
    products,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
      hasNextPage: skip + products.length < total,
      hasPreviousPage: filters.page > 1,
    },
  };
}

function emptyPage(page, limit) {
  return {
    products: [],
    pagination: { page, limit, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: page > 1 },
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
