import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    mobile: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      // "admin" is never accepted at registration; create admins with npm run create-admin.
      enum: ["patient", "doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider", "admin"],
      required: true,
    },
    // The single owner admin. Only the owner can create, block or re-key other admins.
    isOwner: { type: Boolean, default: false },
    // Admins sign in with email + password + their own secret access code; only its hash is stored.
    adminCodeHash: { type: String, select: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    profileImage: { type: String, default: "" },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    // When and which version of the Terms and Privacy Policy the user accepted at sign-up.
    termsAcceptedAt: Date,
    // Set when the person proved they own the email with a one-time code at sign-up.
    emailVerifiedAt: Date,
    termsVersion: String,
    // Refer & earn: this person's own code, and who referred them (set at sign-up).
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    // Set when the person deleted their account; the record stays only as an anonymous placeholder.
    deletedAt: Date,
    passwordChangedAt: { type: Date, select: false },
    tokenVersion: { type: Number, default: 0, select: false },
    // Only a SHA-256 hash of the emailed reset token is stored.
    passwordResetTokenHash: { type: String, select: false, index: { sparse: true } },
    passwordResetExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);

userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  // Tokens issued before a password change stop working (see requireAuth).
  if (!this.isNew) {
    this.passwordChangedAt = new Date();
    this.tokenVersion = (this.tokenVersion ?? 0) + 1;
  }
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.set("toJSON", {
  transform(_document, result) {
    delete result.password;
    delete result.passwordChangedAt;
    delete result.tokenVersion;
    delete result.passwordResetTokenHash;
    delete result.passwordResetExpiresAt;
    delete result.adminCodeHash;
    delete result.__v;
    return result;
  },
});

export default mongoose.model("User", userSchema);
