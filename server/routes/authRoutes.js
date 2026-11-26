import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  completeProfile,
  getCurrentUser,
  getAuthSetupStatus,
  googleOAuthCallback,
  logout,
  refreshSession,
  startGoogleOAuth,
} from "../controllers/authController.js";
import { authenticateAccessToken, requireDatabase, requireTrustedOrigin } from "../middleware/auth.js";

const router = Router();
router.use((_request, response, next) => {
  response.set("Cache-Control", "no-store, private");
  next();
});
const oauthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "TooManyRequests", message: "Too many sign-in attempts. Please try again later." },
});
const profileLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "TooManyRequests", message: "Too many profile attempts. Please try again later." },
});
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "TooManyRequests", message: "Too many session refreshes. Please try again later." },
});

router.get("/google", oauthLimiter, startGoogleOAuth);
router.get("/status", getAuthSetupStatus);
router.get("/google/callback", oauthLimiter, requireDatabase, googleOAuthCallback);
router.post("/complete-profile", profileLimiter, requireTrustedOrigin, requireDatabase, completeProfile);
router.post("/refresh", refreshLimiter, requireTrustedOrigin, requireDatabase, refreshSession);
router.post("/logout", requireTrustedOrigin, logout);
router.get("/me", requireDatabase, authenticateAccessToken, getCurrentUser);

export default router;
