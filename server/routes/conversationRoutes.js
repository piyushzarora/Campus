import { Router } from "express";
import {
  closeConversation,
  createOrGetConversation,
  getConversation,
  listConversations,
  markConversationRead,
} from "../controllers/conversationController.js";
import { authenticateAccessToken, requireDatabase } from "../middleware/auth.js";
import asyncHandler from "../utils/asyncHandler.js";
import { listMessages, requireActiveConversation, sendImageMessage, sendTextMessage } from "../controllers/messageController.js";
import { uploadChatImage } from "../middleware/upload.js";

const router = Router();
router.use(requireDatabase, authenticateAccessToken);
router.get("/", asyncHandler(listConversations));
router.post("/", asyncHandler(createOrGetConversation));
router.get("/:id/messages", asyncHandler(listMessages));
router.post("/:id/messages", asyncHandler(sendTextMessage));
router.post("/:id/images", asyncHandler(requireActiveConversation), uploadChatImage, asyncHandler(sendImageMessage));
router.patch("/:id/read", asyncHandler(markConversationRead));
router.patch("/:id/close", asyncHandler(closeConversation));
router.get("/:id", asyncHandler(getConversation));

export default router;
