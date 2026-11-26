import { Router } from "express";
import {
  deactivateOwnAccount,
  getOwnProfile,
  getPublicProfile,
  getUserListings,
  getUserSoldListings,
  updateOwnProfile,
} from "../controllers/userController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import { uploadProfileAvatar } from "../middleware/upload.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.get("/me", requireDatabase, authenticateAccessToken, asyncHandler(getOwnProfile));
router.put("/me", requireDatabase, authenticateAccessToken, uploadProfileAvatar, asyncHandler(updateOwnProfile));
router.patch("/me/deactivate", requireDatabase, authenticateAccessToken, asyncHandler(deactivateOwnAccount));
router.get("/:id/listings", requireDatabase, asyncHandler(getUserListings));
router.get("/:id/sold", requireDatabase, asyncHandler(getUserSoldListings));
router.get("/:id", requireDatabase, asyncHandler(getPublicProfile));

export default router;
