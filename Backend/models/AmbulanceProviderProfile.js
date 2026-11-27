import mongoose from "mongoose";

// The owner of one or more private ambulances: a driver-owner, an agency or a hospital.
// Their vehicles can take bookings only after an admin approves the provider AND each vehicle.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    providerName: { type: String, required: true, trim: true, maxlength: 160 },
    providerType: { type: String, enum: ["individual", "agency", "hospital"], required: true },
    // Agency / hospital registration, if any. Accepted only at registration.
    registrationNumber: { type: String, default: "", trim: true, maxlength: 60 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    isApproved: { type: Boolean, default: false, index: true },
    approvedAt: Date,
    // Trips cancelled by this provider after accepting; admins review providers who cancel often.
    cancelledTrips: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.model("AmbulanceProviderProfile", schema);
