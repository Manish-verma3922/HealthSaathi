import mongoose from "mongoose";

// A monthly programme for a long-term condition, e.g. "Diabetes Care": doctor follow-ups,
// regular tests and a medicine discount for one fixed monthly price.
export const CARE_CONDITIONS = ["diabetes", "blood_pressure", "heart", "thyroid", "general"];
export const PLAN_MONTHS = [1, 3, 6, 12];

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    condition: { type: String, enum: CARE_CONDITIONS, required: true },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    monthlyPrice: { type: Number, required: true, min: 0, max: 100000 },
    // What the member gets, one line each ("2 doctor consultations a month").
    benefits: { type: [String], default: [] },
    consultsPerMonth: { type: Number, min: 0, max: 30, default: 1 },
    medicineDiscountPercent: { type: Number, min: 0, max: 50, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export default mongoose.model("CarePlan", schema);
