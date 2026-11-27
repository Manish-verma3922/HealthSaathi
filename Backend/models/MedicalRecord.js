import mongoose from "mongoose";

export const RECORD_CATEGORIES = ["lab_report", "scan", "discharge_summary", "prescription", "vaccination", "other"];

// A report the patient keeps in their health records; the file lives in the
// "medical_records" GridFS bucket. `member` is empty for the account holder.
const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: RECORD_CATEGORIES, default: "other" },
    recordDate: Date,
    notes: { type: String, default: "", trim: true, maxlength: 500 },
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileName: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, enum: ["application/pdf", "image/jpeg", "image/png"], required: true },
    size: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);

export default mongoose.model("MedicalRecord", schema);
