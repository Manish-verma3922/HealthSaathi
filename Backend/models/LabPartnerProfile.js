import mongoose from "mongoose";

// A diagnostic lab / pathology centre. Patients see it only after an admin
// checks the license and pins it on the map inside a service area (isListed).
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    labName: { type: String, required: true, trim: true, maxlength: 160 },
    // Clinical establishment / lab registration number; accepted only at registration.
    labLicenseNumber: { type: String, required: true, unique: true, trim: true, maxlength: 60 },
    // NABL certificate number, if the lab has one (shown as a trust badge).
    nablNumber: { type: String, default: "", trim: true, maxlength: 60 },
    gstNumber: { type: String, default: "", trim: true, maxlength: 20 },
    // Pathologist who verifies and signs reports.
    pathologistName: { type: String, required: true, trim: true, maxlength: 120 },
    labAddress: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    // Set by the admin at approval, from the map pin.
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    homeCollection: {
      isAvailable: { type: Boolean, default: false },
      radiusKm: { type: Number, min: 1, max: 50, default: 8 },
      baseCharge: { type: Number, min: 0, max: 2000, default: 50 },
      perKmCharge: { type: Number, min: 0, max: 200, default: 0 },
    },
    // Weekly opening hours, same shape as a doctor's (see utils/slots.js).
    availability: {
      slotMinutes: { type: Number, default: 30 },
      // Bookings the lab can take in one slot.
      slotCapacity: { type: Number, min: 1, max: 50, default: 3 },
      weekly: [{
        _id: false,
        day: { type: Number, min: 0, max: 6, required: true },
        start: { type: String, required: true },
        end: { type: String, required: true },
      }],
    },
    // Average patient rating and number of reviews (kept up to date by the review controller).
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviews: { type: Number, min: 0, default: 0 },
    isListed: { type: Boolean, default: false, index: true },
    verifiedAt: Date,
  },
  { timestamps: true },
);

export default mongoose.model("LabPartnerProfile", schema);
