import { Router } from "express";
import { deleteMessage } from "../controllers/messageController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.delete("/:id", requireDatabase, authenticateAccessToken, asyncHandler(deleteMessage));

export default router;
