import mongoose from "mongoose";
import { PLAN_MONTHS } from "./CarePlan.js";

// requested → active (our care team called, payment taken) → expired / cancelled.
export const ENROLLMENT_STATUSES = ["requested", "active", "expired", "cancelled"];

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    personName: { type: String, default: "", trim: true, maxlength: 120 },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: "CarePlan", required: true },
    planName: { type: String, required: true },
    months: { type: Number, enum: PLAN_MONTHS, required: true },
    monthlyPrice: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    notes: { type: String, default: "", trim: true, maxlength: 500 },
    status: { type: String, enum: ENROLLMENT_STATUSES, default: "requested", index: true },
    startsOn: { type: String, default: "" }, // "YYYY-MM-DD"
    endsOn: { type: String, default: "", index: true },
    adminNote: { type: String, default: "", trim: true, maxlength: 500 },
    renewalReminded: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model("CarePlanEnrollment", schema);
