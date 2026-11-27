import mongoose from "mongoose";
import { healthFields } from "./healthFields.js";

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    dateOfBirth: Date,
    gender: { type: String, enum: ["male", "female", "other", "prefer_not_to_say"] },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    ...healthFields,
    emergencyContact: {
      name: { type: String, trim: true, maxlength: 120, default: "" },
      phone: { type: String, trim: true, maxlength: 15, default: "" },
      relation: { type: String, trim: true, maxlength: 40, default: "" },
    },
  },
  { timestamps: true },
);

export default mongoose.model("PatientProfile", schema);
