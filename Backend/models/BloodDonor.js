import mongoose from "mongoose";

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Someone willing to donate blood. Their phone number is never listed: it is shared only
// with a person whose blood request they choose to answer.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true, index: true },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    latitude: { type: Number, min: -90, max: 90, required: true },
    longitude: { type: Number, min: -180, max: 180, required: true },
    // "YYYY-MM-DD"; donors can give whole blood again after 90 days.
    lastDonatedOn: { type: String, default: "" },
    isAvailable: { type: Boolean, default: true, index: true },
    donations: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

export default mongoose.model("BloodDonor", schema);
