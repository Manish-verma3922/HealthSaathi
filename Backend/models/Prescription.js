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
    // A prescription can be used for orders until this date (PRESCRIPTION_VALID_DAYS after upload,
    // 180 by default) and for at most PRESCRIPTION_MAX_ORDERS orders, so one old paper cannot
    // be used again and again for prescription-only medicines.
    validUntil: Date,
    ordersPlaced: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

export const prescriptionValidDays = () => Math.max(1, Number(process.env.PRESCRIPTION_VALID_DAYS || 180));
export const prescriptionMaxOrders = () => Math.max(1, Number(process.env.PRESCRIPTION_MAX_ORDERS || 3));

// Older prescriptions without a stored date count from their upload.
export const prescriptionExpiry = (prescription) =>
  prescription.validUntil
    ?? new Date(new Date(prescription.createdAt || Date.now()).getTime() + prescriptionValidDays() * 24 * 60 * 60 * 1000);

schema.pre("save", function setValidity() {
  if (!this.validUntil) this.validUntil = new Date(Date.now() + prescriptionValidDays() * 24 * 60 * 60 * 1000);
});

export default mongoose.model("Prescription", schema);
