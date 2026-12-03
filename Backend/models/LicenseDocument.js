import mongoose from "mongoose";

// A partner's licence or registration certificate (doctor's council registration, drug licence,
// lab licence, driving licence, ambulance registration), kept in the "licenses" GridFS bucket.
// An admin checks it before approving the partner. One current document per account.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    fileName: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, enum: ["application/pdf", "image/jpeg", "image/png"], required: true },
    size: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);

export default mongoose.model("LicenseDocument", schema);
