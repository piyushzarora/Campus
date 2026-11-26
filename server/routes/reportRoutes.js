import { Router } from "express";
import rateLimit from "express-rate-limit";
import { createReport } from "../controllers/reportController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "TooManyReports", message: "You’ve sent several reports recently. Please try again later." },
});
router.post("/", requireDatabase, authenticateAccessToken, reportLimiter, asyncHandler(createReport));

export default router;
