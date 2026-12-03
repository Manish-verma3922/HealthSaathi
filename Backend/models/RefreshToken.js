import mongoose from "mongoose";

// One signed-in device. The client keeps a random refresh token; only its SHA-256 hash is stored.
// Each refresh replaces the token with a new one in the same "family". If an already-replaced
// token is used again (a stolen copy), the whole family is revoked and that device must sign in again.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    family: { type: String, required: true, index: true },
    // Must match the user's tokenVersion: a password change or "sign out everywhere" ends every session.
    tokenVersion: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    replacedAt: Date,
    revokedAt: Date,
    userAgent: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true },
);

// Expired sessions are removed automatically.
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("RefreshToken", schema);
