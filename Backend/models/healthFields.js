// Health details kept for the account holder (PatientProfile) and each family member.
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const shortList = (max) => ({
  type: [{ type: String, trim: true, maxlength: 120 }],
  default: [],
  validate: { validator: (list) => list.length <= max, message: `Up to ${max} entries.` },
});

export const healthFields = {
  bloodGroup: { type: String, enum: [...BLOOD_GROUPS, ""], default: "" },
  heightCm: { type: Number, min: 30, max: 250 },
  weightKg: { type: Number, min: 1, max: 400 },
  allergies: shortList(20),
  chronicConditions: shortList(20),
  currentMedications: shortList(30),
};

export const HEALTH_FIELD_NAMES = Object.keys(healthFields);
