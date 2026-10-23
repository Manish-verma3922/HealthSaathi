import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true, index: true },
    scheduledAt: { type: Date, required: true },
    consultationMode: { type: String, enum: ["in_person", "online"], default: "in_person" },
    patientNote: { type: String, default: "", trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ["requested", "confirmed", "rejected", "cancelled", "completed"],
      default: "requested",
    },
    // Shown to the patient when the doctor rejects or cancels.
    statusReason: { type: String, default: "", trim: true, maxlength: 300 },
    // Advice the doctor shares with the patient when completing the consultation.
    doctorNote: { type: String, default: "", trim: true, maxlength: 2000 },
    respondedAt: Date,
    completedAt: Date,
  },
  { timestamps: true },
);

// One open booking per doctor per slot, even when two patients book at the same instant.
schema.index(
  { doctor: 1, scheduledAt: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ["requested", "confirmed"] } } },
);

export default mongoose.model("Appointment", schema);
