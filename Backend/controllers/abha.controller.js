import PatientProfile from "../models/PatientProfile.js";

// ABHA (Ayushman Bharat Health Account) details the patient links to Health Saathi.
// Fetching records from other hospitals through ABDM needs Health Saathi to be an
// approved ABDM partner; until then the patient stores their ABHA here and it travels
// with their records to the doctors they consult.

// "91123456789012" or "91-1234-5678-9012" → "91-1234-5678-9012"; null when not 14 digits.
export const normaliseAbhaNumber = (value) => {
  const digits = String(value ?? "").replace(/[\s-]/g, "");
  if (!/^\d{14}$/.test(digits)) return null;
  return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}-${digits.slice(10)}`;
};

// "asha.singh@abdm" (or "@sbx" for the ABDM sandbox); a bare "asha.singh" gets "@abdm".
export const normaliseAbhaAddress = (value) => {
  let address = String(value ?? "").trim().toLowerCase();
  if (address && !address.includes("@")) address = `${address}@abdm`;
  return /^[a-z0-9._]{3,32}@(abdm|sbx)$/.test(address) ? address : null;
};

const view = (profile) => ({ abhaNumber: profile?.abhaNumber ?? "", abhaAddress: profile?.abhaAddress ?? "" });

export const getMyAbha = async (req, res, next) => {
  try {
    const profile = await PatientProfile.findOne({ user: req.user._id }).select("abhaNumber abhaAddress").lean();
    return res.json(view(profile));
  } catch (error) {
    return next(error);
  }
};

// PUT /api/abha { abhaNumber, abhaAddress } — either may be "" to remove it.
export const saveMyAbha = async (req, res, next) => {
  try {
    const body = req.body || {};
    const update = {};
    if (body.abhaNumber !== undefined) {
      const number = body.abhaNumber === "" ? "" : normaliseAbhaNumber(body.abhaNumber);
      if (number === null) return res.status(400).json({ message: "ABHA number has 14 digits, e.g. 91-1234-5678-9012." });
      update.abhaNumber = number;
    }
    if (body.abhaAddress !== undefined) {
      const address = body.abhaAddress === "" ? "" : normaliseAbhaAddress(body.abhaAddress);
      if (address === null) return res.status(400).json({ message: "ABHA address looks like yourname@abdm." });
      update.abhaAddress = address;
    }
    if (!Object.keys(update).length) return res.status(400).json({ message: "Enter your ABHA number or ABHA address." });
    const profile = await PatientProfile.findOneAndUpdate({ user: req.user._id }, { $set: update }, { returnDocument: "after", runValidators: true })
      .select("abhaNumber abhaAddress").lean();
    if (!profile) return res.status(404).json({ message: "Patient profile was not found." });
    const linked = profile.abhaNumber || profile.abhaAddress;
    return res.json({ message: linked ? "ABHA saved. Your doctors will see it with your records." : "ABHA removed.", ...view(profile) });
  } catch (error) {
    return next(error);
  }
};
