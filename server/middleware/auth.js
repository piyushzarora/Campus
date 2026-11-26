import User from "../models/User.js";
import { isDatabaseConnected } from "../config/db.js";
import { AuthConfigurationError, verifyAccessToken } from "../utils/authTokens.js";

export function requireDatabase(_request, response, next) {
  if (!isDatabaseConnected()) {
    return response.status(503).json({
      error: "DatabaseUnavailable",
      message: "MongoDB is not connected. Configure MONGODB_URI in .env and restart the server.",
    });
  }
  return next();
}

export function requireTrustedOrigin(request, response, next) {
  const configuredOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;
  if (request.get("origin") !== configuredOrigin) {
    return response.status(403).json({
      error: "UntrustedOrigin",
      message: "This browser request did not come from the configured CAMPUS frontend.",
    });
  }
  return next();
}

export async function authenticateAccessToken(request, response, next) {
  const authorization = request.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return response.status(401).json({ error: "AuthenticationRequired", message: "Sign in to continue." });
  }

  let claims;
  try {
    claims = verifyAccessToken(match[1]);
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return response.status(error.statusCode).json({ error: "AuthNotConfigured", message: error.message });
    }
    return response.status(401).json({ error: "InvalidToken", message: "The access token is invalid or expired." });
  }
  if (claims.typ !== "access" || !claims.sub) {
    return response.status(401).json({ error: "InvalidToken", message: "The access token is invalid." });
  }

  try {
    const user = await User.findById(claims.sub).select("+isAdmin +email +phone +verificationNote");
    if (!user || user.accountStatus !== "Active") {
      return response.status(401).json({ error: "AccountUnavailable", message: "This account cannot sign in." });
    }

    request.authUser = user;
    return next();
  } catch (error) {
    console.error("Could not load authenticated account:", error.message);
    return response.status(503).json({ error: "DatabaseUnavailable", message: "Your account could not be checked. Please try again." });
  }
}
