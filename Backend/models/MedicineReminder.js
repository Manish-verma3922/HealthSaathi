import mongoose from "mongoose";

// "Take Metformin 500, 1 tablet, at 09:00 and 21:00 after food" — a push reminder at each time
// (India time), a record of doses taken or skipped, and a "running low, reorder?" alert.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // For a family member of the account holder (empty = the account holder).
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    personName: { type: String, default: "", trim: true, maxlength: 120 },
    medicineName: { type: String, required: true, trim: true, maxlength: 160 },
    // The shop listing, when the reminder was made from one (used for "reorder").
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", default: null },
    dose: { type: String, default: "", trim: true, maxlength: 80 },
    instructions: { type: String, default: "", trim: true, maxlength: 200 },
    // "HH:MM" in India time, e.g. ["09:00", "21:00"].
    times: { type: [String], required: true },
    // 0 = Sunday … 6 = Saturday; empty means every day.
    daysOfWeek: { type: [Number], default: [] },
    startDate: { type: String, required: true }, // "YYYY-MM-DD"
    endDate: { type: String, default: "" },
    // Pills left; empty when not counted. Each "taken" removes pillsPerDose.
    pillsLeft: { type: Number, min: 0, default: null },
    pillsPerDose: { type: Number, min: 0.25, max: 20, default: 1 },
    refillAlertAt: { type: Number, min: 0, default: 5 },
    refillAlertSent: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    // The last reminder sent ("YYYY-MM-DD HH:MM"), so each dose is reminded once.
    lastSentSlot: { type: String, default: "" },
    log: [{
      _id: false,
      slot: { type: String, required: true },
      status: { type: String, enum: ["taken", "skipped"], required: true },
      at: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true },
);

schema.index({ isActive: 1, times: 1 });

export default mongoose.model("MedicineReminder", schema);
