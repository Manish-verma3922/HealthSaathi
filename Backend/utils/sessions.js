import { createHash, randomBytes, randomUUID } from "node:crypto";
import RefreshToken from "../models/RefreshToken.js";
import User from "../models/User.js";
import { createAccessToken } from "./auth.js";

const DAY_MS = 24 * 60 * 60 * 1000;
// Two tabs (or a retry after a lost reply) may send the same token within a few seconds.
// That is not treated as theft; the client re-reads the newer token it already saved.
const REUSE_GRACE_MS = 60 * 1000;

const refreshDays = () => Math.max(1, Number(process.env.REFRESH_TOKEN_DAYS || 30));
const hash = (token) => createHash("sha256").update(token).digest("hex");

const saveRefreshToken = async (user, { family = randomUUID(), userAgent = "" } = {}) => {
  const token = randomBytes(48).toString("hex");
  await RefreshToken.create({
    user: user._id,
    tokenHash: hash(token),
    family,
    tokenVersion: user.tokenVersion ?? 0,
    expiresAt: new Date(Date.now() + refreshDays() * DAY_MS),
    userAgent: String(userAgent || "").slice(0, 300),
  });
  return token;
};

// A short-lived access token plus a long-lived refresh token for a new sign-in.
// `user` must have been loaded with +tokenVersion.
export const issueSession = async (user, req) => ({
  token: createAccessToken(user),
  refreshToken: await saveRefreshToken(user, { userAgent: req?.get?.("user-agent") }),
});

export class SessionError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

// Swaps a refresh token for a new access + refresh token pair.
export const rotateSession = async (refreshToken, req) => {
  if (typeof refreshToken !== "string" || !/^[a-f0-9]{96}$/.test(refreshToken)) {
    throw new SessionError("Your session has ended. Please sign in again.");
  }
  const saved = await RefreshToken.findOne({ tokenHash: hash(refreshToken) });
  if (!saved || saved.revokedAt || saved.expiresAt <= new Date()) {
    throw new SessionError("Your session has ended. Please sign in again.");
  }
  if (saved.replacedAt) {
    if (Date.now() - saved.replacedAt.getTime() < REUSE_GRACE_MS) {
      throw new SessionError("This session was just refreshed. Use the newer token.", 409);
    }
    // An old token came back long after it was replaced: someone may have copied it.
    await RefreshToken.updateMany({ family: saved.family, revokedAt: null }, { $set: { revokedAt: new Date() } });
    throw new SessionError("For your safety this session was ended. Please sign in again.");
  }

  const user = await User.findById(saved.user).select("+tokenVersion");
  if (!user?.isActive || (user.tokenVersion ?? 0) !== saved.tokenVersion) {
    await RefreshToken.updateOne({ _id: saved._id }, { $set: { revokedAt: new Date() } });
    throw new SessionError("Your session has ended. Please sign in again.");
  }

  // Only one request may replace this token, even if two arrive at once.
  const claimed = await RefreshToken.updateOne(
    { _id: saved._id, replacedAt: null, revokedAt: null },
    { $set: { replacedAt: new Date() } },
  );
  if (!claimed.modifiedCount) throw new SessionError("This session was just refreshed. Use the newer token.", 409);

  const next = await saveRefreshToken(user, { family: saved.family, userAgent: req?.get?.("user-agent") });
  return { token: createAccessToken(user), refreshToken: next, user };
};

// Ends one device's session (sign-out).
export const revokeSession = async (refreshToken) => {
  if (typeof refreshToken !== "string" || !refreshToken) return;
  const saved = await RefreshToken.findOne({ tokenHash: hash(refreshToken) }).select("family").lean();
  if (saved) await RefreshToken.updateMany({ family: saved.family, revokedAt: null }, { $set: { revokedAt: new Date() } });
};

// Ends every session of the user (password change, sign out everywhere, account deletion).
export const revokeAllSessions = (userId) => RefreshToken.deleteMany({ user: userId });
