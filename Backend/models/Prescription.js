import mongoose from "mongoose";

// A prescription a patient uploaded; the file itself lives in the "prescriptions" GridFS bucket.
const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileName: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, enum: ["application/pdf", "image/jpeg", "image/png"], required: true },
    size: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);

export default mongoose.model("Prescription", schema);
