import mongoose from "mongoose";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import Report from "../models/Report.js";
import User from "../models/User.js";
import { emitToUser } from "../socket/hub.js";

const adminUserFields = "name profileImage department course graduationYear academicStatus verificationStatus accountStatus isAdmin activeListingsCount totalSoldCount totalDonatedCount createdAt";

function text(value, label, max = 100, optional = false) {
  if (typeof value !== "string") {
    if (optional && value === undefined) return "";
    throw Object.assign(new Error(`${label} must be text.`), { statusCode: 400 });
  }
  const result = value.trim();
  if ((!optional && !result) || result.length > max) throw Object.assign(new Error(`${label} is required and must be ${max} characters or fewer.`), { statusCode: 400 });
  return result;
}

export async function getAdminStats(_request, response) {
  const [totalUsers, activeListings, totalTransactions, donations, pendingVerifications, openReports] = await Promise.all([
    User.countDocuments({ accountStatus: { $ne: "Deactivated" } }),
    Product.countDocuments({ isDeleted: false, isArchived: false, productStatus: { $ne: "Sold" } }),
    Product.countDocuments({ isDeleted: false, productStatus: "Sold" }),
    Product.countDocuments({ isDeleted: false, listingType: "Donate", productStatus: "Sold" }),
    User.countDocuments({ verificationStatus: "Pending", accountStatus: "Active" }),
    Report.countDocuments({ status: "Open" }),
  ]);
  return response.json({ stats: { totalUsers, activeListings, totalTransactions, donations, pendingVerifications, openReports } });
}

export async function listVerifications(_request, response) {
  const users = await User.find({ verificationStatus: { $in: ["Pending", "Rejected"] }, accountStatus: "Active" })
    .select(`${adminUserFields} +verificationNote`)
    .sort({ createdAt: 1 })
    .limit(200)
    .lean();
  return response.json({ users });
}

export async function reviewVerification(request, response) {
  const { status, note = "" } = request.body || {};
  if (!mongoose.Types.ObjectId.isValid(request.params.userId)) return response.status(404).json({ error: "UserNotFound", message: "User not found." });
  if (!["Verified", "Rejected"].includes(status)) return response.status(400).json({ error: "InvalidVerification", message: "Choose Verified or Rejected." });
  let verificationNote;
  try { verificationNote = text(note, "Review note", 500, true); }
  catch (error) { return response.status(400).json({ error: "InvalidVerification", message: error.message }); }
  const user = await User.findById(request.params.userId);
  if (!user || user.accountStatus !== "Active") return response.status(404).json({ error: "UserNotFound", message: "Active user not found." });
  user.verificationStatus = status;
  user.verifiedAt = status === "Verified" ? new Date() : null;
  user.verifiedBy = request.authUser._id;
  user.verificationNote = status === "Rejected" ? verificationNote : "";
  await user.save();
  emitToUser(user._id, "verificationUpdated", { status });
  return response.json({ user: { _id: user._id, name: user.name, verificationStatus: user.verificationStatus, verificationNote: user.verificationNote, verifiedAt: user.verifiedAt } });
}

export async function listReports(request, response) {
  const status = ["Open", "Reviewed", "Dismissed", "Actioned"].includes(request.query.status) ? request.query.status : "Open";
  const reports = await Report.find({ status }).populate("reporterId", "name profileImage").sort({ createdAt: -1 }).limit(250).lean();
  const productIds = reports.filter((item) => item.targetType === "Product").map(({ targetId }) => targetId);
  const userIds = reports.filter((item) => item.targetType === "User").map(({ targetId }) => targetId);
  const [products, users] = await Promise.all([
    productIds.length ? Product.find({ _id: { $in: productIds } }).select("title images price listingType productStatus isArchived isDeleted sellerId").populate("sellerId", "name profileImage").lean() : [],
    userIds.length ? User.find({ _id: { $in: userIds } }).select("name profileImage department course academicStatus verificationStatus accountStatus").lean() : [],
  ]);
  const targetById = new Map([...products, ...users].map((target) => [String(target._id), target]));
  return response.json({ reports: reports.map((report) => ({ ...report, target: targetById.get(String(report.targetId)) || null })) });
}

export async function reviewReport(request, response) {
  const { action, adminNote = "" } = request.body || {};
  if (!mongoose.Types.ObjectId.isValid(request.params.reportId)) return response.status(404).json({ error: "ReportNotFound", message: "Report not found." });
  if (!["dismiss", "warn", "removeListing", "suspendUser"].includes(action)) return response.status(400).json({ error: "InvalidAction", message: "Choose a valid review action." });
  let note;
  try { note = text(adminNote, "Admin note", 500, true); }
  catch (error) { return response.status(400).json({ error: "InvalidAction", message: error.message }); }
  const report = await Report.findById(request.params.reportId);
  if (!report) return response.status(404).json({ error: "ReportNotFound", message: "Report not found." });
  if (report.status !== "Open" && action !== "dismiss") return response.status(409).json({ error: "ReportAlreadyReviewed", message: "This report has already been reviewed." });

  if (action === "removeListing") {
    if (report.targetType !== "Product") return response.status(400).json({ error: "InvalidAction", message: "Remove listing is available for listing reports." });
    const product = await Product.findById(report.targetId);
    if (product && !product.isDeleted) {
      const wasActive = !product.isArchived && product.productStatus !== "Sold";
      product.isDeleted = true;
      product.deletedAt = new Date();
      await product.save();
      if (wasActive) await User.updateOne({ _id: product.sellerId, activeListingsCount: { $gt: 0 } }, { $inc: { activeListingsCount: -1 } });
    }
  }
  if (action === "suspendUser") {
    let targetUserId = report.targetId;
    if (report.targetType === "Product") {
      const product = await Product.findById(report.targetId).select("sellerId");
      if (!product) return response.status(404).json({ error: "ReportTargetNotFound", message: "The listing was removed." });
      targetUserId = product.sellerId;
    }
    if (String(targetUserId) === String(request.authUser._id)) return response.status(400).json({ error: "CannotSuspendSelf", message: "You cannot suspend your own admin account." });
    const targetUser = await User.findById(targetUserId).select("+isAdmin");
    if (targetUser?.isAdmin) return response.status(403).json({ error: "CannotSuspendAdmin", message: "Admin accounts cannot be suspended from a user report." });
    if (targetUser) {
      targetUser.accountStatus = "Suspended";
      targetUser.refreshTokenHash = null;
      targetUser.refreshTokenExpiresAt = null;
      targetUser.previousRefreshTokenHash = null;
      targetUser.previousRefreshTokenExpiresAt = null;
      await targetUser.save();
      emitToUser(targetUser._id, "accountSuspended", {});
    }
  }
  if (action === "warn") {
    let targetUserId = report.targetId;
    if (report.targetType === "Product") {
      const product = await Product.findById(report.targetId).select("sellerId");
      if (!product) return response.status(404).json({ error: "ReportTargetNotFound", message: "The listing was removed." });
      targetUserId = product.sellerId;
    }
    const targetUser = await User.findById(targetUserId).select("+moderationNote +moderationNoticeAt");
    if (targetUser) {
      targetUser.moderationNote = note || "The campus team reviewed a report about your account or listing.";
      targetUser.moderationNoticeAt = new Date();
      await targetUser.save();
      emitToUser(targetUser._id, "moderationNotice", {});
    }
  }

  report.status = action === "dismiss" ? "Dismissed" : action === "warn" ? "Reviewed" : "Actioned";
  report.adminNote = note || (action === "warn" ? "Reviewed by the campus team." : "");
  report.reviewedBy = request.authUser._id;
  report.reviewedAt = new Date();
  await report.save();
  return response.json({ report: { _id: report._id, status: report.status, adminNote: report.adminNote } });
}

export async function searchAdminUsers(request, response) {
  const query = typeof request.query.q === "string" ? request.query.q.trim().slice(0, 80) : "";
  const filter = {};
  filter.isAdmin = { $ne: true };
  if (request.query.status && ["Active", "Suspended", "Deactivated"].includes(request.query.status)) filter.accountStatus = request.query.status;
  if (query) {
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ name: new RegExp(escaped, "i") }, { department: new RegExp(escaped, "i") }, { course: new RegExp(escaped, "i") }];
  }
  const users = await User.find(filter).select(adminUserFields).sort({ createdAt: -1 }).limit(100).lean();
  return response.json({ users });
}

export async function setUserStatus(request, response) {
  if (!mongoose.Types.ObjectId.isValid(request.params.userId)) return response.status(404).json({ error: "UserNotFound", message: "User not found." });
  const { status } = request.body || {};
  if (!["Active", "Suspended", "Deactivated"].includes(status)) return response.status(400).json({ error: "InvalidStatus", message: "Choose Active, Suspended, or Deactivated." });
  if (String(request.params.userId) === String(request.authUser._id)) return response.status(400).json({ error: "CannotChangeSelf", message: "You cannot change your own admin account status." });
  const user = await User.findById(request.params.userId).select("+isAdmin");
  if (!user || user.isAdmin) return response.status(404).json({ error: "UserNotFound", message: "This user cannot be managed here." });
  user.accountStatus = status;
  if (status !== "Active") {
    user.refreshTokenHash = null;
    user.refreshTokenExpiresAt = null;
    user.previousRefreshTokenHash = null;
    user.previousRefreshTokenExpiresAt = null;
  }
  await user.save();
  if (status !== "Active") emitToUser(user._id, "accountSuspended", {});
  return response.json({ user: { _id: user._id, accountStatus: user.accountStatus } });
}

export async function listAdminCategories(_request, response) {
  const categories = await Category.find().sort({ name: 1 }).lean();
  return response.json({ categories });
}

export async function createCategory(request, response) {
  const body = request.body || {};
  try {
    const name = text(body.name, "Category name", 80);
    const description = text(body.description || "", "Description", 300, true);
    const icon = text(body.icon || "📦", "Icon", 80);
    const subcategories = normalizeSubcategories(body.subcategories || []);
    const category = await Category.create({ name, description, icon, subcategories });
    return response.status(201).json({ category });
  } catch (error) {
    if (error.code === 11000) return response.status(409).json({ error: "DuplicateCategory", message: "A category with this name already exists." });
    if (error.statusCode) return response.status(400).json({ error: "InvalidCategory", message: error.message });
    throw error;
  }
}

function normalizeSubcategories(items) {
  if (!Array.isArray(items) || items.length > 50) throw Object.assign(new Error("Add up to 50 subcategories."), { statusCode: 400 });
  const names = items.map((item) => text(typeof item === "string" ? item : item.name, "Subcategory name", 80));
  if (new Set(names.map((item) => item.toLowerCase())).size !== names.length) throw Object.assign(new Error("Subcategory names must be unique."), { statusCode: 400 });
  return names.map((name) => ({ name }));
}

export async function updateCategory(request, response) {
  if (!mongoose.Types.ObjectId.isValid(request.params.categoryId)) return response.status(404).json({ error: "CategoryNotFound", message: "Category not found." });
  const category = await Category.findById(request.params.categoryId);
  if (!category) return response.status(404).json({ error: "CategoryNotFound", message: "Category not found." });
  const body = request.body || {};
  try {
    if (body.name !== undefined) category.name = text(body.name, "Category name", 80);
    if (body.description !== undefined) category.description = text(body.description, "Description", 300, true);
    if (body.icon !== undefined) category.icon = text(body.icon, "Icon", 80);
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") throw Object.assign(new Error("isActive must be true or false."), { statusCode: 400 });
      category.isActive = body.isActive;
    }
    if (body.subcategories !== undefined) category.subcategories = normalizeSubcategories(body.subcategories);
    await category.save();
    return response.json({ category });
  } catch (error) {
    if (error.code === 11000) return response.status(409).json({ error: "DuplicateCategory", message: "A category with this name already exists." });
    if (error.statusCode) return response.status(400).json({ error: "InvalidCategory", message: error.message });
    throw error;
  }
}

export async function addSubcategory(request, response) {
  if (!mongoose.Types.ObjectId.isValid(request.params.categoryId)) return response.status(404).json({ error: "CategoryNotFound", message: "Category not found." });
  const category = await Category.findById(request.params.categoryId);
  if (!category) return response.status(404).json({ error: "CategoryNotFound", message: "Category not found." });
  try {
    const name = text(request.body?.name, "Subcategory name", 80);
    if (category.subcategories.some((item) => item.name.toLowerCase() === name.toLowerCase())) return response.status(409).json({ error: "DuplicateSubcategory", message: "This subcategory already exists." });
    category.subcategories.push({ name });
    await category.save();
    return response.status(201).json({ category });
  } catch (error) {
    if (error.statusCode) return response.status(400).json({ error: "InvalidSubcategory", message: error.message });
    throw error;
  }
}

export async function updateSubcategory(request, response) {
  if (!mongoose.Types.ObjectId.isValid(request.params.categoryId) || !mongoose.Types.ObjectId.isValid(request.params.subcategoryId)) return response.status(404).json({ error: "CategoryNotFound", message: "Category or subcategory not found." });
  const category = await Category.findById(request.params.categoryId);
  const subcategory = category?.subcategories.id(request.params.subcategoryId);
  if (!category || !subcategory) return response.status(404).json({ error: "CategoryNotFound", message: "Category or subcategory not found." });
  try {
    if (request.method === "DELETE") category.subcategories.pull(request.params.subcategoryId);
    else {
      const name = text(request.body?.name, "Subcategory name", 80);
      if (category.subcategories.some((item) => !item._id.equals(subcategory._id) && item.name.toLowerCase() === name.toLowerCase())) return response.status(409).json({ error: "DuplicateSubcategory", message: "This subcategory already exists." });
      subcategory.name = name;
    }
    await category.save();
    return response.json({ category });
  } catch (error) {
    if (error.statusCode) return response.status(400).json({ error: "InvalidSubcategory", message: error.message });
    throw error;
  }
}
