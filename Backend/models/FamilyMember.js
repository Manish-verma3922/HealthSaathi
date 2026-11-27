import mongoose from "mongoose";
import { healthFields } from "./healthFields.js";

export const RELATIONS = ["spouse", "father", "mother", "son", "daughter", "brother", "sister", "grandparent", "other"];
export const MAX_FAMILY_MEMBERS = 10;

// Someone the account holder books consultations and orders medicines for.
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    relation: { type: String, enum: RELATIONS, required: true },
    dateOfBirth: Date,
    gender: { type: String, enum: ["male", "female", "other", "prefer_not_to_say"] },
    mobile: { type: String, trim: true, match: /^$|^[6-9]\d{9}$/, default: "" },
    ...healthFields,
  },
  { timestamps: true },
);

export default mongoose.model("FamilyMember", schema);
