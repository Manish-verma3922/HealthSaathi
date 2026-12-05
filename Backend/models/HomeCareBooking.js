import mongoose from "mongoose";

// requested → confirmed (by our team) → assigned (caregiver named) → completed; cancelled at any point before.
export const HOME_CARE_STATUSES = ["requested", "confirmed", "assigned", "completed", "cancelled"];
export const HOME_CARE_NEXT = {
  requested: ["confirmed", "cancelled"],
  confirmed: ["assigned", "cancelled"],
  assigned: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    patientName: { type: String, default: "", trim: true, maxlength: 120 },
    service: { type: mongoose.Schema.Types.ObjectId, ref: "HomeCareService", required: true },
    serviceName: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    sessions: { type: Number, required: true, min: 1, max: 30 },
    total: { type: Number, required: true, min: 0 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    location: { latitude: Number, longitude: Number },
    scheduledAt: { type: Date, required: true },
    notes: { type: String, default: "", trim: true, maxlength: 500 },
    status: { type: String, enum: HOME_CARE_STATUSES, default: "requested", index: true },
    // The registered home care partner doing the visit (null when the admin types a caregiver by hand).
    provider: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    caregiver: {
      name: { type: String, trim: true, maxlength: 120 },
      phone: { type: String, trim: true, maxlength: 20 },
    },
    adminNote: { type: String, default: "", trim: true, maxlength: 500 },
    // Paid to the caregiver in cash or UPI after the visit.
    paymentMethod: { type: String, enum: ["cod"], default: "cod" },
    cancelledBy: { type: String, enum: ["patient", "admin", ""], default: "" },
    completedAt: Date,
  },
  { timestamps: true },
);

export default mongoose.model("HomeCareBooking", schema);
