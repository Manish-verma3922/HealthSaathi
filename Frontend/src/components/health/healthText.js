export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export const RELATIONS = {
  spouse: "Spouse",
  father: "Father",
  mother: "Mother",
  son: "Son",
  daughter: "Daughter",
  brother: "Brother",
  sister: "Sister",
  grandparent: "Grandparent",
  other: "Other",
};

export const GENDERS = { male: "Male", female: "Female", other: "Other", prefer_not_to_say: "Prefer not to say" };

export const RECORD_LABELS = {
  lab_report: "Lab report",
  scan: "Scan / X-ray",
  discharge_summary: "Discharge summary",
  prescription: "Prescription",
  vaccination: "Vaccination",
  other: "Other",
};

// "64 years · Female · B+ · 160 cm · 58 kg"
export const formatPersonLine = (person) =>
  [
    person.age !== null && person.age !== undefined && `${person.age} years`,
    GENDERS[person.gender],
    person.bloodGroup,
    person.heightCm && `${person.heightCm} cm`,
    person.weightKg && `${person.weightKg} kg`,
  ].filter(Boolean).join(" · ");
