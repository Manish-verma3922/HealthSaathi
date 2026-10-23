import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    dateOfBirth: Date,
    gender: { type: String, enum: ["male", "female", "other", "prefer_not_to_say"] },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    drivingLicenseNumber: { type: String, required: true, unique: true, trim: true },
    vehicleType: { type: String, enum: ["bike", "scooter", "cycle", "other"], required: true },
    vehicleNumber: { type: String, required: true, trim: true, maxlength: 20 },
    // Riders can go online only after an admin checks their documents.
    isApproved: { type: Boolean, default: false },
    isOnline: { type: Boolean, default: false },
    currentLocation: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
      updatedAt: Date,
    },
  },
  { timestamps: true },
);

export default mongoose.model("DeliveryBoyProfile", schema);
