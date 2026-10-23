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
  },
  { timestamps: true },
);

export default mongoose.model("Appointment", schema);
