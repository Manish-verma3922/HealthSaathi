import mongoose from "mongoose";

// A child's vaccine: when it was given, and which reminders were already sent.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    vaccineKey: { type: String, required: true },
    givenOn: { type: Date, default: null },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    // "3d" (three days before) and "due" (on the day).
    remindersSent: { type: [String], default: [] },
  },
  { timestamps: true },
);

schema.index({ user: 1, member: 1, vaccineKey: 1 }, { unique: true });

export default mongoose.model("VaccinationRecord", schema);
