// Health details of the account holder and their family members: reading input,
// resolving "who is this for", and the summary a doctor sees during a consultation.
import mongoose from "mongoose";
import FamilyMember from "../models/FamilyMember.js";
import PatientProfile from "../models/PatientProfile.js";
import User from "../models/User.js";
import { BLOOD_GROUPS } from "../models/healthFields.js";

const LIST_LIMITS = { allergies: 20, chronicConditions: 20, currentMedications: 30 };

// Accepts a list or a comma-separated string; trims, drops blanks and duplicates.
const readList = (value, max) => {
  const items = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : null;
  if (!items) return null;
  const seen = new Set();
  return items
    .filter((item) => typeof item === "string")
    .map((item) => item.trim().slice(0, 120))
    .filter((item) => item && !seen.has(item.toLowerCase()) && seen.add(item.toLowerCase()))
    .slice(0, max);
};

const readMeasure = (value, min, max, label) => {
  if (value === "" || value === null) return { unset: true };
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) return { error: `${label} must be between ${min} and ${max}.` };
  return { value: Math.round(number * 10) / 10 };
};

/**
 * Validates the health fields present in `body`. Returns { set, unset } for a
 * Mongoose update, or { error }. Fields that are absent are left unchanged.
 */
export const readHealthInput = (body = {}, { allowEmergencyContact = false } = {}) => {
  const set = {};
  const unset = {};
  if (body.bloodGroup !== undefined) {
    if (!["", ...BLOOD_GROUPS].includes(body.bloodGroup)) return { error: "Choose a valid blood group." };
    set.bloodGroup = body.bloodGroup;
  }
  for (const [field, min, max, label] of [["heightCm", 30, 250, "Height (cm)"], ["weightKg", 1, 400, "Weight (kg)"]]) {
    if (body[field] === undefined) continue;
    const result = readMeasure(body[field], min, max, label);
    if (result.error) return { error: result.error };
    if (result.unset) unset[field] = "";
    else set[field] = result.value;
  }
  for (const [field, max] of Object.entries(LIST_LIMITS)) {
    if (body[field] === undefined) continue;
    const list = readList(body[field], max);
    if (!list) return { error: `${field} must be a list.` };
    set[field] = list;
  }
  if (allowEmergencyContact && body.emergencyContact !== undefined) {
    const contact = body.emergencyContact || {};
    const phone = typeof contact.phone === "string" ? contact.phone.replace(/\D/g, "") : "";
    if (phone && !/^\d{10}$/.test(phone)) return { error: "Emergency contact phone must have 10 digits." };
    set.emergencyContact = {
      name: typeof contact.name === "string" ? contact.name.trim().slice(0, 120) : "",
      phone,
      relation: typeof contact.relation === "string" ? contact.relation.trim().slice(0, 40) : "",
    };
  }
  return { set, unset };
};

/**
 * Who a booking, order or record is for. `memberId` empty / "self" means the account
 * holder. Returns { member: null | FamilyMember, name } or { error, status }.
 */
export const resolvePerson = async (user, memberId) => {
  if (!memberId || memberId === "self") return { member: null, name: user.fullName };
  if (!mongoose.isValidObjectId(memberId)) return { error: "Family member is invalid.", status: 400 };
  const member = await FamilyMember.findOne({ _id: memberId, owner: user._id }).lean();
  if (!member) return { error: "That family member was not found in your account.", status: 404 };
  return { member, name: member.fullName };
};

export const ageFrom = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
};

const pickHealth = (source = {}) => ({
  bloodGroup: source.bloodGroup || "",
  heightCm: source.heightCm ?? null,
  weightKg: source.weightKg ?? null,
  allergies: source.allergies ?? [],
  chronicConditions: source.chronicConditions ?? [],
  currentMedications: source.currentMedications ?? [],
});

/**
 * The person's identity and health details: the account holder (member null) or a
 * family member. `user` may be a User document or id.
 */
export const personDetails = async (user, member) => {
  if (member) {
    const doc = member.fullName ? member : await FamilyMember.findById(member).lean();
    if (!doc) return null;
    return {
      memberId: doc._id,
      fullName: doc.fullName,
      relation: doc.relation,
      dateOfBirth: doc.dateOfBirth ?? null,
      age: ageFrom(doc.dateOfBirth),
      gender: doc.gender ?? null,
      mobile: doc.mobile || "",
      ...pickHealth(doc),
    };
  }
  const userId = user?._id ?? user;
  const [account, profile] = await Promise.all([
    User.findById(userId).select("fullName mobile").lean(),
    PatientProfile.findOne({ user: userId }).lean(),
  ]);
  return {
    memberId: null,
    fullName: account?.fullName ?? "Patient",
    relation: "self",
    dateOfBirth: profile?.dateOfBirth ?? null,
    age: ageFrom(profile?.dateOfBirth),
    gender: profile?.gender ?? null,
    mobile: account?.mobile ?? "",
    ...pickHealth(profile ?? {}),
    abhaNumber: profile?.abhaNumber ?? "",
    abhaAddress: profile?.abhaAddress ?? "",
    emergencyContact: profile?.emergencyContact ?? { name: "", phone: "", relation: "" },
  };
};

// The short health summary a doctor sees for an appointment's patient.
export const healthSnapshot = async (appointment) => {
  const person = await personDetails(appointment.patient, appointment.member);
  if (!person) return null;
  const { emergencyContact: _contact, mobile: _mobile, ...rest } = person;
  return rest;
};
