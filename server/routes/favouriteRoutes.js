import { Router } from "express";
import {
  addFavourite,
  getFavourites,
  removeFavourite,
} from "../controllers/favouriteController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
router.use(requireDatabase, authenticateAccessToken);
router.get("/", asyncHandler(getFavourites));
router.post("/:productId", asyncHandler(addFavourite));
router.delete("/:productId", asyncHandler(removeFavourite));

export default router;
