import mongoose from "mongoose";
import { BLOOD_GROUPS } from "./BloodDonor.js";

// "Need 2 units of B+ at District Hospital by tomorrow." Nearby donors who can give are
// notified; a donor who answers shares their name and phone with the requester.
export const BLOOD_REQUEST_STATUSES = ["open", "fulfilled", "cancelled", "expired"];

const schema = new mongoose.Schema(
  {
    requester: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    patientName: { type: String, required: true, trim: true, maxlength: 120 },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    units: { type: Number, required: true, min: 1, max: 10 },
    hospital: { type: String, required: true, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    latitude: { type: Number, min: -90, max: 90, required: true },
    longitude: { type: Number, min: -180, max: 180, required: true },
    neededBy: { type: Date, required: true },
    contactPhone: { type: String, required: true, trim: true, maxlength: 15 },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    status: { type: String, enum: BLOOD_REQUEST_STATUSES, default: "open", index: true },
    notifiedDonors: { type: Number, default: 0 },
    responses: [{
      _id: false,
      donor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      name: { type: String, required: true },
      phone: { type: String, required: true },
      bloodGroup: { type: String, enum: BLOOD_GROUPS },
      at: { type: Date, default: Date.now },
    }],
  },
  { timestamps: true },
);

export default mongoose.model("BloodRequest", schema);
