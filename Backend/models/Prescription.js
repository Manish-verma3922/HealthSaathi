import mongoose from "mongoose";

// A prescription file in the "prescriptions" GridFS bucket: either one the patient
// uploaded, or the PDF of an e-prescription a doctor issued after a consultation.
const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileName: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, enum: ["application/pdf", "image/jpeg", "image/png"], required: true },
    size: { type: Number, required: true, min: 1 },
    source: { type: String, enum: ["upload", "doctor"], default: "upload" },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile" },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment" },
  },
  { timestamps: true },
);

export default mongoose.model("Prescription", schema);
