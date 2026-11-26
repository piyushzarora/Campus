import mongoose from "mongoose";
import Product from "../models/Product.js";
import Report from "../models/Report.js";
import User from "../models/User.js";

const reasons = ["Inappropriate content", "Spam or fake listing", "Prohibited item", "Suspicious user", "Other"];

export async function createReport(request, response) {
  const { targetType, targetId, reason } = request.body || {};
  const details = typeof request.body?.details === "string" ? request.body.details.trim() : "";
  if (!["Product", "User"].includes(targetType) || !mongoose.Types.ObjectId.isValid(targetId)) {
    return response.status(400).json({ error: "InvalidReport", message: "Choose a valid listing or user to report." });
  }
  if (!reasons.includes(reason)) return response.status(400).json({ error: "InvalidReport", message: "Choose a report reason." });
  if (details.length > 500 || (reason === "Other" && !details)) {
    return response.status(400).json({ error: "InvalidReport", message: "Add a short explanation for this report." });
  }

  if (targetType === "User" && String(targetId) === String(request.authUser._id)) {
    return response.status(400).json({ error: "SelfReport", message: "You cannot report your own profile." });
  }
  if (targetType === "Product") {
    const product = await Product.findOne({ _id: targetId, isDeleted: false }).select("sellerId");
    if (!product) return response.status(404).json({ error: "ReportTargetNotFound", message: "This listing is no longer available to report." });
    if (String(product.sellerId) === String(request.authUser._id)) {
      return response.status(400).json({ error: "SelfReport", message: "You cannot report your own listing." });
    }
  } else if (!await User.exists({ _id: targetId, accountStatus: "Active" })) {
    return response.status(404).json({ error: "ReportTargetNotFound", message: "This profile could not be found." });
  }

  await Report.create({ reporterId: request.authUser._id, targetType, targetId, reason, details });
  return response.status(201).json({ message: "Thanks for reporting. Our team will review this." });
}
