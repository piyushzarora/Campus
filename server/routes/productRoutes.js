import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  archiveProduct,
  changeProductStatus,
  createProduct,
  getProduct,
  listProducts,
  softDeleteProduct,
  updateProduct,
} from "../controllers/productController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import { ensureActiveListingCapacity } from "../middleware/listingCap.js";
import { uploadListingImages } from "../middleware/upload.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "TooManyRequests", message: "Too many listing updates. Please try again later." },
});

router.get("/", requireDatabase, asyncHandler(listProducts));
router.get("/:id", requireDatabase, asyncHandler(getProduct));
router.post(
  "/",
  requireDatabase,
  authenticateAccessToken,
  asyncHandler(ensureActiveListingCapacity),
  writeLimiter,
  uploadListingImages({ required: true }),
  asyncHandler(createProduct),
);
router.put(
  "/:id",
  requireDatabase,
  authenticateAccessToken,
  writeLimiter,
  uploadListingImages({ required: false }),
  asyncHandler(updateProduct),
);
router.patch("/:id/status", requireDatabase, authenticateAccessToken, writeLimiter, asyncHandler(changeProductStatus));
router.patch("/:id/archive", requireDatabase, authenticateAccessToken, writeLimiter, asyncHandler(archiveProduct));
router.delete("/:id", requireDatabase, authenticateAccessToken, writeLimiter, asyncHandler(softDeleteProduct));

export default router;
