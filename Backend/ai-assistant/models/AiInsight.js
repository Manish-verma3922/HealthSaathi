import mongoose from "mongoose";

// What platform doctors usually do for one condition, built from AiLearningCase records.
// Only "trusted" (enough independent doctors agree) or admin-"approved" insights reach patients.
const counted = { _id: false, name: String, count: Number };

const schema = new mongoose.Schema(
  {
    conditionKey: { type: String, required: true, unique: true },
    condition: { type: String, required: true },
    caseCount: { type: Number, default: 0 },
    doctorCount: { type: Number, default: 0 },
    symptoms: [counted],
    medicines: [{ ...counted, dosage: String, frequency: String, durationDays: Number }],
    advice: [counted],
    ageBands: [counted],
    status: { type: String, enum: ["learning", "trusted", "approved", "rejected"], default: "learning", index: true },
    // Set when an admin approves or rejects; automatic updates then leave status alone.
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
    adminNote: { type: String, trim: true, maxlength: 500, default: "" },
    lastLearnedAt: Date,
  },
  { timestamps: true },
);

export const USABLE_INSIGHT_STATUSES = ["trusted", "approved"];

export default mongoose.model("AiInsight", schema);
