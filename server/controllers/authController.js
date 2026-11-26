import { randomBytes } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { isDatabaseConnected } from "../config/db.js";
import { isCloudinaryConfigured } from "../config/cloudinary.js";
import User from "../models/User.js";
import {
  AuthConfigurationError,
  constantTimeEqual,
  hashToken,
  signAccessToken,
  signOnboardingToken,
  signRefreshToken,
  verifyOnboardingToken,
  verifyRefreshToken,
} from "../utils/authTokens.js";

const refreshCookieName = "campus_refresh";
const onboardingCookieName = "campus_onboarding";
const oauthStateCookieName = "campus_oauth_state";
const isProduction = () => process.env.NODE_ENV === "production";
const cookieBaseOptions = () => {
  const sameSite = process.env.COOKIE_SAME_SITE || "lax";
  return {
    httpOnly: true,
    secure: isProduction() || sameSite === "none",
    sameSite,
  };
};

function frontendUrl(pathname) {
  const base = process.env.CLIENT_URL || "http://localhost:5173";
  return new URL(pathname, base.endsWith("/") ? base : `${base}/`).toString();
}

function clearAuthCookie(response, name, path) {
  response.clearCookie(name, { ...cookieBaseOptions(), path });
}

function getGoogleClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const callbackUrl = process.env.GOOGLE_CALLBACK_URL?.trim();
  const accessSecret = process.env.JWT_ACCESS_SECRET?.trim();
  const refreshSecret = process.env.JWT_REFRESH_SECRET?.trim();
  if (
    !clientId || clientId.startsWith("YOUR_") ||
    !clientSecret || clientSecret.startsWith("YOUR_") ||
    !callbackUrl
  ) {
    throw new AuthConfigurationError(
      "Google sign-in is not configured. Follow the Google OAuth steps in .env.example.",
    );
  }
  return new OAuth2Client(clientId, clientSecret, callbackUrl);
}

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    profileImage: user.profileImage,
    phone: user.phone || "",
    department: user.department,
    course: user.course,
    graduationYear: user.graduationYear,
    academicStatus: user.academicStatus,
    verificationStatus: user.verificationStatus,
    verificationNote: user.verificationNote || "",
    verifiedAt: user.verifiedAt,
    bio: user.bio,
    activeListingsCount: user.activeListingsCount,
    totalSoldCount: user.totalSoldCount,
    totalDonatedCount: user.totalDonatedCount,
    isAdmin: Boolean(user.isAdmin),
    createdAt: user.createdAt,
  };
}

async function issueSession(user, response) {
  const accessToken = signAccessToken(user._id);
  const refresh = signRefreshToken(user._id);
  user.refreshTokenHash = refresh.hash;
  user.refreshTokenExpiresAt = refresh.expiresAt;
  user.previousRefreshTokenHash = null;
  user.previousRefreshTokenExpiresAt = null;
  await user.save();

  response.cookie(refreshCookieName, refresh.token, {
    ...cookieBaseOptions(),
    path: "/api/auth",
    maxAge: refresh.maxAge,
  });
  return { accessToken, user: publicUser(user) };
}

function authError(response, error) {
  if (error instanceof AuthConfigurationError) {
    return response.status(503).json({ error: "AuthNotConfigured", message: error.message });
  }
  if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
    return response.status(401).json({ error: "InvalidToken", message: "The token is invalid or expired." });
  }
  console.error("Authentication request failed:", error);
  return response.status(500).json({ error: "AuthenticationFailed", message: "Authentication could not be completed." });
}

function normalizeText(value, field, maxLength, required = true) {
  if (typeof value !== "string") {
    if (!required && (value === undefined || value === null)) return "";
    throw Object.assign(new Error(`${field} must be text.`), { statusCode: 400 });
  }
  const normalized = value.trim();
  if (required && !normalized) {
    throw Object.assign(new Error(`${field} is required.`), { statusCode: 400 });
  }
  if (normalized.length > maxLength) {
    throw Object.assign(new Error(`${field} must be ${maxLength} characters or fewer.`), { statusCode: 400 });
  }
  return normalized;
}

export function startGoogleOAuth(_request, response) {
  try {
    const google = getGoogleClient();
    const state = randomBytes(32).toString("base64url");
    response.cookie(oauthStateCookieName, state, {
      ...cookieBaseOptions(),
      path: "/api/auth/google/callback",
      maxAge: 10 * 60 * 1000,
    });
    return response.redirect(302, google.generateAuthUrl({
      access_type: "online",
      include_granted_scopes: true,
      prompt: "select_account",
      scope: ["openid", "email", "profile"],
      state,
      nonce: state,
    }));
  } catch (error) {
    return authError(response, error);
  }
}

export function getAuthSetupStatus(_request, response) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const callbackUrl = process.env.GOOGLE_CALLBACK_URL?.trim();
  const accessSecret = process.env.JWT_ACCESS_SECRET?.trim();
  const refreshSecret = process.env.JWT_REFRESH_SECRET?.trim();
  const googleOAuthConfigured = Boolean(
    clientId && !clientId.startsWith("YOUR_") &&
    clientSecret && !clientSecret.startsWith("YOUR_") &&
    callbackUrl,
  );
  return response.json({
    googleOAuthConfigured,
    databaseConnected: isDatabaseConnected(),
    jwtConfigured: Boolean(accessSecret && refreshSecret && !accessSecret.startsWith("YOUR_") && !refreshSecret.startsWith("YOUR_")),
    cloudinaryConfigured: isCloudinaryConfigured(),
  });
}

export async function googleOAuthCallback(request, response) {
  clearAuthCookie(response, oauthStateCookieName, "/api/auth/google/callback");
  if (request.query.error) {
    return response.redirect(303, frontendUrl("login?error=google_sign_in_cancelled"));
  }

  try {
    const state = typeof request.query.state === "string" ? request.query.state : "";
    const savedState = request.cookies?.[oauthStateCookieName] || "";
    const code = typeof request.query.code === "string" ? request.query.code : "";
    if (!code || !constantTimeEqual(state, savedState)) {
      return response.status(400).json({ error: "InvalidOAuthState", message: "Google sign-in could not be verified. Please try again." });
    }

    const google = getGoogleClient();
    const { tokens } = await google.getToken(code);
    if (!tokens.id_token) {
      return response.status(401).json({ error: "GoogleIdentityMissing", message: "Google did not return a verified identity." });
    }
    const ticket = await google.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const profile = ticket.getPayload();
    if (!profile?.sub || !profile.email || profile.email_verified !== true || profile.nonce !== state) {
      return response.status(403).json({ error: "GoogleEmailUnverified", message: "Use a Google account with a verified email address." });
    }

    const email = profile.email.trim().toLowerCase();
    let user = await User.findOne({ googleId: profile.sub })
      .select("+googleId +email +phone +isAdmin +verificationNote +refreshTokenHash +refreshTokenExpiresAt");

    if (!user) {
      const emailUser = await User.findOne({ email })
        .select("+googleId +email +phone +isAdmin +verificationNote +refreshTokenHash +refreshTokenExpiresAt");
      if (emailUser && emailUser.googleId !== profile.sub) {
        return response.status(409).json({ error: "AccountConflict", message: "This email is already linked to another sign-in account." });
      }
      user = emailUser;
    }

    if (user) {
      if (user.accountStatus !== "Active") {
        return response.status(403).json({ error: "AccountUnavailable", message: "This account cannot sign in. Contact campus support for help." });
      }
      if (user.googleId !== profile.sub) {
        user.googleId = profile.sub;
        await user.save();
      }
      await issueSession(user, response);
      return response.redirect(303, frontendUrl("auth/callback"));
    }

    const onboardingToken = signOnboardingToken({
      googleId: profile.sub,
      email,
      name: String(profile.name || "").trim().slice(0, 100),
      profileImage: String(profile.picture || "").slice(0, 2048),
    });
    response.cookie(onboardingCookieName, onboardingToken, {
      ...cookieBaseOptions(),
      path: "/api/auth/complete-profile",
      maxAge: 10 * 60 * 1000,
    });
    return response.redirect(303, frontendUrl("complete-profile"));
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return response.redirect(303, frontendUrl("login?error=google_sign_in_failed"));
    }
    if (error instanceof AuthConfigurationError) return authError(response, error);
    console.error("Google OAuth callback failed:", error);
    return response.redirect(303, frontendUrl("login?error=google_sign_in_failed"));
  }
}

export async function completeProfile(request, response) {
  try {
    const body = request.body || {};
    const rawOnboardingToken = request.cookies?.[onboardingCookieName];
    if (!rawOnboardingToken) {
      return response.status(401).json({ error: "OnboardingExpired", message: "Your sign-in step expired. Start again with Google." });
    }
    const claims = verifyOnboardingToken(rawOnboardingToken);
    if (claims.typ !== "onboarding" || !claims.profile?.googleId || !claims.profile?.email) {
      return response.status(401).json({ error: "InvalidOnboarding", message: "Start again with Google sign-in." });
    }

    const department = normalizeText(body.department, "Department", 100);
    const course = normalizeText(body.course, "Course", 100);
    const academicStatus = body.academicStatus;
    if (!["Student", "Alumni"].includes(academicStatus)) {
      return response.status(400).json({ error: "InvalidProfile", message: "Choose Student or Alumni as your academic status." });
    }
    const graduationYear = Number(body.graduationYear);
    const maxGraduationYear = new Date().getFullYear() + 10;
    if (!Number.isInteger(graduationYear) || graduationYear < 1950 || graduationYear > maxGraduationYear) {
      return response.status(400).json({ error: "InvalidProfile", message: `Graduation year must be between 1950 and ${maxGraduationYear}.` });
    }
    let phone;
    let bio;
    try {
      phone = normalizeText(body.phone, "Phone", 30, false);
      bio = normalizeText(body.bio, "Bio", 200, false);
    } catch (validationError) {
      return response.status(400).json({ error: "InvalidProfile", message: validationError.message });
    }

    const domain = process.env.INSTITUTION_EMAIL_DOMAIN?.trim().toLowerCase().replace(/^@/, "");
    const emailDomain = claims.profile.email.split("@").at(-1)?.toLowerCase();
    const isInstitutional = Boolean(domain && emailDomain === domain);
    const user = await User.create({
      googleId: claims.profile.googleId,
      email: claims.profile.email,
      name: claims.profile.name || claims.profile.email.split("@")[0],
      profileImage: claims.profile.profileImage,
      phone,
      department,
      course,
      graduationYear,
      academicStatus,
      verificationStatus: isInstitutional ? "Verified" : "Pending",
      verifiedAt: isInstitutional ? new Date() : null,
    });

    const session = await issueSession(user, response);
    clearAuthCookie(response, onboardingCookieName, "/api/auth/complete-profile");
    return response.status(201).json(session);
  } catch (error) {
    if (error.statusCode === 400) {
      return response.status(400).json({ error: "InvalidProfile", message: error.message });
    }
    if (error?.code === 11000) {
      clearAuthCookie(response, onboardingCookieName, "/api/auth/complete-profile");
      return response.status(409).json({ error: "AccountAlreadyExists", message: "An account already exists for this Google profile. Sign in again." });
    }
    return authError(response, error);
  }
}

export function getCurrentUser(request, response) {
  return response.json({ user: publicUser(request.authUser) });
}

export async function refreshSession(request, response) {
  try {
    const token = request.cookies?.[refreshCookieName];
    if (!token) {
      return response.status(401).json({ error: "RefreshRequired", message: "Sign in to continue." });
    }
    const claims = verifyRefreshToken(token);
    if (claims.typ !== "refresh" || !claims.sub || !claims.jti) {
      return response.status(401).json({ error: "InvalidRefreshToken", message: "Sign in again to continue." });
    }

    const oldHash = hashToken(token);
    const accessToken = signAccessToken(claims.sub);
    const refresh = signRefreshToken(claims.sub);
    const user = await User.findOneAndUpdate(
      {
        _id: claims.sub,
        accountStatus: "Active",
        refreshTokenHash: oldHash,
        refreshTokenExpiresAt: { $gt: new Date() },
      },
      {
        $set: {
          previousRefreshTokenHash: oldHash,
          previousRefreshTokenExpiresAt: new Date(Date.now() + 5_000),
          refreshTokenHash: refresh.hash,
          refreshTokenExpiresAt: refresh.expiresAt,
        },
      },
      { new: true, runValidators: true },
    ).select("+email +phone +isAdmin +verificationNote");

    if (!user) {
      // A second tab may submit the same rotating cookie at nearly the same time.
      // Accept that one in-flight request briefly without rotating the cookie again.
      const recentlyRotated = await User.findOne({
        _id: claims.sub,
        accountStatus: "Active",
        previousRefreshTokenHash: oldHash,
        previousRefreshTokenExpiresAt: { $gt: new Date() },
      }).select("+email +phone +isAdmin +verificationNote");
      if (recentlyRotated) {
        return response.json({
          accessToken: signAccessToken(recentlyRotated._id),
          user: publicUser(recentlyRotated),
        });
      }
      clearAuthCookie(response, refreshCookieName, "/api/auth");
      return response.status(401).json({ error: "RefreshRejected", message: "Your session expired. Sign in again." });
    }

    response.cookie(refreshCookieName, refresh.token, {
      ...cookieBaseOptions(),
      path: "/api/auth",
      maxAge: refresh.maxAge,
    });
    return response.json({ accessToken, user: publicUser(user) });
  } catch (error) {
    clearAuthCookie(response, refreshCookieName, "/api/auth");
    return authError(response, error);
  }
}

export async function logout(request, response) {
  const token = request.cookies?.[refreshCookieName];
  try {
    if (token && isDatabaseConnected()) {
      const claims = verifyRefreshToken(token);
      if (claims.typ === "refresh" && claims.sub) {
        await User.updateOne(
          {
            _id: claims.sub,
            $or: [
              { refreshTokenHash: hashToken(token) },
              { previousRefreshTokenHash: hashToken(token) },
            ],
          },
          {
            $set: {
              refreshTokenHash: null,
              refreshTokenExpiresAt: null,
              previousRefreshTokenHash: null,
              previousRefreshTokenExpiresAt: null,
            },
          },
        );
      }
    }
  } catch {
    // Logout is idempotent: even an expired/invalid cookie must be cleared.
  }
  clearAuthCookie(response, refreshCookieName, "/api/auth");
  clearAuthCookie(response, onboardingCookieName, "/api/auth/complete-profile");
  return response.status(204).end();
}
