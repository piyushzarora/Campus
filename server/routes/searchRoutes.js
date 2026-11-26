import { Router } from "express";
import rateLimit from "express-rate-limit";
import { searchProducts } from "../controllers/productController.js";
import { requireDatabase } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "TooManyRequests", message: "You’re searching a little too quickly. Try again in a moment." },
});

router.get("/", requireDatabase, searchLimiter, asyncHandler(searchProducts));

export default router;
