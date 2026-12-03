import mongoose from "mongoose";

// Who opened whose health data, and when. Patients can see the entries about them,
// admins can see all of them. Entries are kept for a year.
export const ACCESS_ACTIONS = [
  "health_profile.view",
  "medical_record.view",
  "prescription.view",
  "consultation_file.view",
  "lab_report.view",
  "license.view",
  "user.view",
];

const schema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorRole: { type: String, required: true },
    // The patient (or partner, for licence checks) whose data was opened.
    subject: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    action: { type: String, enum: ACCESS_ACTIONS, required: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId },
    ip: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

schema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

export default mongoose.model("AccessLog", schema);
