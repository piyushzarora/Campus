import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

const PLACEHOLDER = /^YOUR_[A-Z0-9_]+_HERE$/;

export class AuthConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "AuthConfigurationError";
    this.statusCode = 503;
  }
}

function getSecret(name) {
  const value = process.env[name]?.trim();
  if (!value || PLACEHOLDER.test(value) || value.length < 32) {
    throw new AuthConfigurationError(
      `${name} is not configured. Follow the setup instructions in .env.example and use a random secret of at least 32 characters.`,
    );
  }
  return value;
}

export function getTokenExpiry(name, fallback) {
  const value = process.env[name]?.trim() || fallback;
  if (!/^\d+[smhd]$/.test(value)) {
    throw new AuthConfigurationError(`${name} must be a duration such as 15m or 7d.`);
  }
  return value;
}

export function expiryToMilliseconds(duration) {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) throw new AuthConfigurationError("Token expiry must use s, m, h, or d units.");
  const factors = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(match[1]) * factors[match[2]];
}

export function signAccessToken(userId) {
  return jwt.sign({ typ: "access" }, getSecret("JWT_ACCESS_SECRET"), {
    subject: String(userId),
    expiresIn: getTokenExpiry("JWT_ACCESS_EXPIRY", "15m"),
    issuer: "campus-api",
    audience: "campus-client",
  });
}

export function signRefreshToken(userId) {
  const expiresIn = getTokenExpiry("JWT_REFRESH_EXPIRY", "7d");
  const token = jwt.sign(
    { typ: "refresh", jti: randomUUID() },
    getSecret("JWT_REFRESH_SECRET"),
    {
      subject: String(userId),
      expiresIn,
      issuer: "campus-api",
      audience: "campus-client",
    },
  );
  return {
    token,
    hash: hashToken(token),
    expiresAt: new Date(Date.now() + expiryToMilliseconds(expiresIn)),
    maxAge: expiryToMilliseconds(expiresIn),
  };
}

export function signOnboardingToken(profile) {
  return jwt.sign({ typ: "onboarding", profile }, getSecret("JWT_ACCESS_SECRET"), {
    expiresIn: "10m",
    issuer: "campus-api",
    audience: "campus-onboarding",
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getSecret("JWT_ACCESS_SECRET"), {
    issuer: "campus-api",
    audience: "campus-client",
  });
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, getSecret("JWT_REFRESH_SECRET"), {
    issuer: "campus-api",
    audience: "campus-client",
  });
}

export function verifyOnboardingToken(token) {
  return jwt.verify(token, getSecret("JWT_ACCESS_SECRET"), {
    issuer: "campus-api",
    audience: "campus-onboarding",
  });
}

export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function constantTimeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && leftBuffer.length > 0
    ? timingSafeEqual(leftBuffer, rightBuffer)
    : false;
}
