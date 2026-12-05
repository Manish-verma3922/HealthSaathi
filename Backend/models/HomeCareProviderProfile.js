import mongoose from "mongoose";
import { HOME_CARE_CATEGORIES } from "./HomeCareService.js";

// A nurse, physiotherapist, caregiver or home care agency. An admin checks the
// registration and approves the account before any home visit is assigned to it.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    providerName: { type: String, required: true, trim: true, maxlength: 160 },
    providerType: { type: String, enum: ["individual", "agency"], required: true },
    // GNM / ANM / B.Sc Nursing / BPT / caregiver training…
    qualification: { type: String, required: true, trim: true, maxlength: 120 },
    // Nursing / physiotherapy council or agency registration. Accepted only at registration.
    registrationNumber: { type: String, default: "", trim: true, maxlength: 60 },
    experience: { type: Number, min: 0, max: 60, default: 0 },
    // Kinds of visits this partner can do.
    categories: { type: [{ type: String, enum: HOME_CARE_CATEGORIES }], default: [] },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    isApproved: { type: Boolean, default: false, index: true },
    approvedAt: Date,
    // The partner switches this off when they cannot take new visits.
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export default mongoose.model("HomeCareProviderProfile", schema);
