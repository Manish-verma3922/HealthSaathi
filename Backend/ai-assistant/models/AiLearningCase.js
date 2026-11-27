import mongoose from "mongoose";

// One anonymised example the assistant learned from a completed doctor consultation.
// No names, contact details or free-form chat are kept — only the clinical pattern.
const schema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true, unique: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile" },
    status: { type: String, enum: ["learned", "skipped"], required: true },
    skipReason: { type: String, default: "" },
    diagnosis: { type: String, trim: true, maxlength: 300 },
    conditionKey: { type: String, index: true },
    symptoms: [String],
    medicines: [{
      _id: false,
      name: String,
      dosage: String,
      frequency: String,
      durationDays: Number,
      instructions: String,
    }],
    advice: [String],
    ageBand: { type: String, default: "" },
    gender: { type: String, default: "" },
    // "claude" when Claude read the consultation, "rules" for keyword extraction.
    extractedBy: { type: String, enum: ["claude", "rules"], default: "rules" },
  },
  { timestamps: true },
);

export default mongoose.model("AiLearningCase", schema);
