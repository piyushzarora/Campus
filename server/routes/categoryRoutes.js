import { Router } from "express";
import { listCategories } from "../controllers/categoryController.js";
import { requireDatabase } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.get("/", requireDatabase, asyncHandler(listCategories));

export default router;
