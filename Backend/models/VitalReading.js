import mongoose from "mongoose";

// One home reading: blood pressure, sugar, weight, pulse, oxygen or temperature.
export const VITAL_TYPES = {
  bp: { label: "Blood pressure", unit: "mmHg" },
  sugar: { label: "Blood sugar", unit: "mg/dL" },
  weight: { label: "Weight", unit: "kg" },
  pulse: { label: "Pulse", unit: "bpm" },
  spo2: { label: "Oxygen (SpO₂)", unit: "%" },
  temperature: { label: "Temperature", unit: "°F" },
};
export const SUGAR_CONTEXTS = ["fasting", "after_meal", "random"];

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    type: { type: String, enum: Object.keys(VITAL_TYPES), required: true },
    // Blood pressure uses systolic/diastolic; everything else uses value.
    systolic: { type: Number, min: 50, max: 260 },
    diastolic: { type: Number, min: 30, max: 160 },
    value: { type: Number },
    context: { type: String, enum: [...SUGAR_CONTEXTS, ""], default: "" },
    takenAt: { type: Date, required: true },
    note: { type: String, default: "", trim: true, maxlength: 200 },
  },
  { timestamps: true },
);

schema.index({ user: 1, member: 1, type: 1, takenAt: -1 });

export default mongoose.model("VitalReading", schema);
