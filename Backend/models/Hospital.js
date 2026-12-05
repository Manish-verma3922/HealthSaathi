import mongoose from "mongoose";

// A hospital patients can be referred to. `acceptsAyushman` marks PM-JAY empanelled hospitals
// where Ayushman card holders get free treatment (up to ₹5 lakh a year per family).
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    type: { type: String, enum: ["government", "private"], required: true },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100, index: true },
    state: { type: String, default: "", trim: true, maxlength: 100 },
    pincode: { type: String, default: "", trim: true, match: /^(\d{6})?$/ },
    phone: { type: String, default: "", trim: true, maxlength: 20 },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    acceptsAyushman: { type: Boolean, default: false, index: true },
    emergency24x7: { type: Boolean, default: false },
    specialties: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export default mongoose.model("Hospital", schema);
