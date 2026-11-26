import { Router } from "express";
import {
  addSubcategory,
  createCategory,
  getAdminStats,
  listAdminCategories,
  listReports,
  listVerifications,
  reviewReport,
  reviewVerification,
  searchAdminUsers,
  setUserStatus,
  updateCategory,
  updateSubcategory,
} from "../controllers/adminController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import isAdmin from "../middleware/isAdmin.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.use(requireDatabase, authenticateAccessToken, isAdmin);
router.get("/stats", asyncHandler(getAdminStats));
router.get("/verifications", asyncHandler(listVerifications));
router.patch("/verifications/:userId", asyncHandler(reviewVerification));
router.get("/reports", asyncHandler(listReports));
router.patch("/reports/:reportId", asyncHandler(reviewReport));
router.get("/users", asyncHandler(searchAdminUsers));
router.patch("/users/:userId/status", asyncHandler(setUserStatus));
router.get("/categories", asyncHandler(listAdminCategories));
router.post("/categories", asyncHandler(createCategory));
router.put("/categories/:categoryId", asyncHandler(updateCategory));
router.post("/categories/:categoryId/subcategories", asyncHandler(addSubcategory));
router.put("/categories/:categoryId/subcategories/:subcategoryId", asyncHandler(updateSubcategory));
router.delete("/categories/:categoryId/subcategories/:subcategoryId", asyncHandler(updateSubcategory));

export default router;
