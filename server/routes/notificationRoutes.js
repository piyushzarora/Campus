import { Router } from "express";
import { listNotifications, markNotificationsRead } from "../controllers/notificationController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.use(requireDatabase, authenticateAccessToken);
router.get("/", asyncHandler(listNotifications));
router.patch("/read", asyncHandler(markNotificationsRead));

export default router;
