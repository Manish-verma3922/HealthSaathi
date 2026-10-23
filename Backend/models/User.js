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
      enum: ["patient", "doctor", "medical_store", "delivery_boy", "admin"],
      required: true,
    },
    profileImage: { type: String, default: "" },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    passwordChangedAt: { type: Date, select: false },
  },
  { timestamps: true },
);

userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  // Tokens issued before a password change stop working (see requireAuth).
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.set("toJSON", {
  transform(_document, result) {
    delete result.password;
    delete result.passwordChangedAt;
    delete result.__v;
    return result;
  },
});

export default mongoose.model("User", userSchema);
