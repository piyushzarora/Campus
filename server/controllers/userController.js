import mongoose from "mongoose";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { deleteCloudinaryImages } from "../middleware/upload.js";

const publicFields = "name profileImage department course graduationYear academicStatus verificationStatus bio activeListingsCount totalSoldCount totalDonatedCount lastSeenAt";
const sellerFields = "name profileImage department course academicStatus verificationStatus lastSeenAt";

function privateProfile(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    profileImage: user.profileImage,
    phone: user.phone || "",
    department: user.department,
    course: user.course,
    graduationYear: user.graduationYear,
    academicStatus: user.academicStatus,
    verificationStatus: user.verificationStatus,
    verificationNote: user.verificationNote || "",
    verifiedAt: user.verifiedAt,
    bio: user.bio,
    activeListingsCount: user.activeListingsCount,
    totalSoldCount: user.totalSoldCount,
    totalDonatedCount: user.totalDonatedCount,
    isAdmin: Boolean(user.isAdmin),
    createdAt: user.createdAt,
  };
}

function normalizeText(value, label, maxLength, { optional = false } = {}) {
  if (typeof value !== "string") {
    if (optional && value === undefined) return "";
    throw Object.assign(new Error(`${label} must be text.`), { statusCode: 400 });
  }
  const text = value.trim();
  if (!optional && !text) throw Object.assign(new Error(`${label} is required.`), { statusCode: 400 });
  if (text.length > maxLength) throw Object.assign(new Error(`${label} must be ${maxLength} characters or fewer.`), { statusCode: 400 });
  return text;
}

export async function getPublicProfile(request, response) {
  if (!mongoose.Types.ObjectId.isValid(request.params.id)) {
    return response.status(404).json({ error: "UserNotFound", message: "This profile could not be found." });
  }
  const user = await User.findOne({ _id: request.params.id, accountStatus: "Active" }).select(publicFields).lean();
  if (!user) return response.status(404).json({ error: "UserNotFound", message: "This profile could not be found." });
  return response.json({ user });
}

export async function getOwnProfile(request, response) {
  const user = await User.findById(request.authUser._id).select("+email +phone +verificationNote +isAdmin");
  if (!user || user.accountStatus !== "Active") {
    return response.status(401).json({ error: "AccountUnavailable", message: "This account cannot be used." });
  }
  return response.json({ user: privateProfile(user) });
}

export async function updateOwnProfile(request, response) {
  try {
    const body = request.body || {};
    const user = await User.findById(request.authUser._id).select("+email +phone +verificationNote +isAdmin");
    if (!user || user.accountStatus !== "Active") {
      return response.status(401).json({ error: "AccountUnavailable", message: "This account cannot be updated." });
    }

    if (body.name !== undefined) user.name = normalizeText(body.name, "Name", 100);
    if (body.department !== undefined) user.department = normalizeText(body.department, "Department", 100);
    if (body.course !== undefined) user.course = normalizeText(body.course, "Course", 100);
    if (body.bio !== undefined) user.bio = normalizeText(body.bio, "Bio", 200, { optional: true });
    if (body.phone !== undefined) user.phone = normalizeText(body.phone, "Phone", 30, { optional: true });
    if (body.graduationYear !== undefined) {
      const year = Number(body.graduationYear);
      if (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 10) {
        throw Object.assign(new Error("Enter a valid graduation year."), { statusCode: 400 });
      }
      user.graduationYear = year;
    }
    if (body.academicStatus !== undefined) {
      if (!["Student", "Alumni"].includes(body.academicStatus)) {
        throw Object.assign(new Error("Choose Student or Alumni as your academic status."), { statusCode: 400 });
      }
      user.academicStatus = body.academicStatus;
    }
    if (request.uploadedAvatar) user.profileImage = request.uploadedAvatar.url;
    await user.save();
    return response.json({ user: privateProfile(user) });
  } catch (error) {
    if (request.uploadedAvatar) await deleteCloudinaryImages([request.uploadedAvatar]);
    if (error.statusCode === 400) return response.status(400).json({ error: "InvalidProfile", message: error.message });
    throw error;
  }
}

export async function deactivateOwnAccount(request, response) {
  const user = await User.findByIdAndUpdate(
    request.authUser._id,
    {
      $set: {
        accountStatus: "Deactivated",
        refreshTokenHash: null,
        refreshTokenExpiresAt: null,
        previousRefreshTokenHash: null,
        previousRefreshTokenExpiresAt: null,
      },
    },
    { new: true },
  );
  response.clearCookie("campus_refresh", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || process.env.COOKIE_SAME_SITE === "none",
    sameSite: process.env.COOKIE_SAME_SITE || "lax",
    path: "/api/auth",
  });
  if (!user) return response.status(404).json({ error: "UserNotFound", message: "This account could not be found." });
  return response.json({ message: "Your account has been deactivated." });
}

export async function getUserListings(request, response) {
  if (!mongoose.Types.ObjectId.isValid(request.params.id)) {
    return response.status(404).json({ error: "UserNotFound", message: "This profile could not be found." });
  }
  if (!await User.exists({ _id: request.params.id, accountStatus: "Active" })) {
    return response.status(404).json({ error: "UserNotFound", message: "This profile could not be found." });
  }
  const [products, total] = await Promise.all([
    Product.find({ sellerId: request.params.id, isDeleted: false, isArchived: false, productStatus: { $ne: "Sold" } })
      .sort({ createdAt: -1 })
      .populate("sellerId", sellerFields)
      .populate("categoryId", "name icon")
      .lean(),
    Product.countDocuments({ sellerId: request.params.id, isDeleted: false, isArchived: false, productStatus: { $ne: "Sold" } }),
  ]);
  return response.json({ products, total });
}

export async function getUserSoldListings(request, response) {
  if (!mongoose.Types.ObjectId.isValid(request.params.id)) {
    return response.status(404).json({ error: "UserNotFound", message: "This profile could not be found." });
  }
  if (!await User.exists({ _id: request.params.id, accountStatus: "Active" })) {
    return response.status(404).json({ error: "UserNotFound", message: "This profile could not be found." });
  }
  const query = { sellerId: request.params.id, isDeleted: false, productStatus: "Sold" };
  const products = await Product.find(query)
    .sort({ soldAt: -1, updatedAt: -1 })
    .populate("sellerId", sellerFields)
    .populate("categoryId", "name icon")
    .lean();
  return response.json({ products, total: products.length });
}
