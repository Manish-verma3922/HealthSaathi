import mongoose from "mongoose";

export const AMBULANCE_TYPES = ["bls", "als", "neonatal", "patient_transport"];
export const EQUIPMENT = [
  "oxygen", "stretcher", "first_aid", "suction", "ventilator", "defibrillator",
  "cardiac_monitor", "infusion_pump", "incubator", "wheelchair",
];
// Papers an admin checks before a private ambulance may take patients.
export const DOCUMENT_KINDS = ["rc", "insurance", "fitness", "permit", "driver_license", "police_verification", "driver_photo"];
export const REQUIRED_DOCUMENTS = ["rc", "insurance", "fitness", "driver_license", "police_verification", "driver_photo"];
// e.g. UP53AB1234, DL1CAB1234, or the BH series 22BH1234AA (spaces removed).
export const VEHICLE_NUMBER = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$|^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;
export const VEHICLE_STATUSES = ["pending", "approved", "rejected", "suspended"];

const schema = new mongoose.Schema(
  {
    provider: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    vehicleNumber: { type: String, required: true, unique: true, trim: true, uppercase: true, match: VEHICLE_NUMBER },
    type: { type: String, enum: AMBULANCE_TYPES, required: true },
    model: { type: String, default: "", trim: true, maxlength: 80 },
    equipment: { type: [{ type: String, enum: EQUIPMENT }], default: [] },
    // The driver currently assigned to this ambulance. Changing the driver needs fresh verification.
    driver: {
      name: { type: String, required: true, trim: true, maxlength: 120 },
      mobile: { type: String, required: true, trim: true, match: /^[6-9]\d{9}$/ },
      licenseNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
    },
    // Paramedic / attendant travelling with the patient, if any.
    attendantName: { type: String, default: "", trim: true, maxlength: 120 },
    documents: [{
      kind: { type: String, enum: DOCUMENT_KINDS, required: true },
      fileId: { type: mongoose.Schema.Types.ObjectId, required: true },
      fileName: String,
      mimeType: String,
      uploadedAt: { type: Date, default: Date.now },
    }],
    status: { type: String, enum: VEHICLE_STATUSES, default: "pending", index: true },
    reviewNote: { type: String, default: "", trim: true, maxlength: 300 },
    approvedAt: Date,
    isOnline: { type: Boolean, default: false },
    currentLocation: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
      updatedAt: Date,
    },
  },
  { timestamps: true },
);

export default mongoose.model("AmbulanceVehicle", schema);
