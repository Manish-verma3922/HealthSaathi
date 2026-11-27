import mongoose from "mongoose";
import FamilyMember, { MAX_FAMILY_MEMBERS, RELATIONS } from "../models/FamilyMember.js";
import { readHealthInput } from "../utils/health.js";

const GENDERS = ["male", "female", "other", "prefer_not_to_say"];

// Validates the member's identity fields (and any health fields). `partial` is for updates.
const readMemberInput = (body = {}, { partial = false } = {}) => {
  const set = {};
  const unset = {};
  if (!partial || body.fullName !== undefined) {
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    if (fullName.length < 2 || fullName.length > 120) return { error: "Enter the family member's full name." };
    set.fullName = fullName;
  }
  if (!partial || body.relation !== undefined) {
    if (!RELATIONS.includes(body.relation)) return { error: "Choose how this person is related to you." };
    set.relation = body.relation;
  }
  if (body.dateOfBirth !== undefined) {
    if (!body.dateOfBirth) {
      unset.dateOfBirth = "";
    } else {
      const date = new Date(`${body.dateOfBirth}`.slice(0, 10));
      if (Number.isNaN(date.getTime()) || date > new Date() || date.getFullYear() < 1900) return { error: "Enter a valid date of birth." };
      set.dateOfBirth = date;
    }
  }
  if (body.gender !== undefined) {
    if (body.gender && !GENDERS.includes(body.gender)) return { error: "Choose a valid gender." };
    if (body.gender) set.gender = body.gender;
    else unset.gender = "";
  }
  if (body.mobile !== undefined) {
    const mobile = typeof body.mobile === "string" ? body.mobile.replace(/\D/g, "").slice(-10) : "";
    if (mobile && !/^[6-9]\d{9}$/.test(mobile)) return { error: "Enter a valid 10-digit mobile number or leave it empty." };
    set.mobile = mobile;
  }
  const health = readHealthInput(body);
  if (health.error) return { error: health.error };
  return { set: { ...set, ...health.set }, unset: { ...unset, ...health.unset } };
};

export const listFamily = async (req, res, next) => {
  try {
    const members = await FamilyMember.find({ owner: req.user._id }).sort({ createdAt: 1 }).lean();
    return res.json({ count: members.length, max: MAX_FAMILY_MEMBERS, members });
  } catch (error) {
    return next(error);
  }
};

export const addFamilyMember = async (req, res, next) => {
  try {
    const { set, error } = readMemberInput(req.body);
    if (error) return res.status(400).json({ message: error });
    if (await FamilyMember.countDocuments({ owner: req.user._id }) >= MAX_FAMILY_MEMBERS) {
      return res.status(409).json({ message: `You can add up to ${MAX_FAMILY_MEMBERS} family members.` });
    }
    const member = await FamilyMember.create({ ...set, owner: req.user._id });
    return res.status(201).json({ message: `${member.fullName} was added to your family.`, member });
  } catch (error) {
    return next(error);
  }
};

export const updateFamilyMember = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.memberId)) return res.status(400).json({ message: "Family member is invalid." });
    const { set, unset, error } = readMemberInput(req.body, { partial: true });
    if (error) return res.status(400).json({ message: error });
    const member = await FamilyMember.findOneAndUpdate(
      { _id: req.params.memberId, owner: req.user._id },
      { $set: set, ...(Object.keys(unset).length && { $unset: unset }) },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!member) return res.status(404).json({ message: "Family member was not found." });
    return res.json({ message: "Details saved.", member });
  } catch (error) {
    return next(error);
  }
};

// Past appointments and orders keep the member's name (patientName), so removal is safe.
export const removeFamilyMember = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.memberId)) return res.status(400).json({ message: "Family member is invalid." });
    const member = await FamilyMember.findOneAndDelete({ _id: req.params.memberId, owner: req.user._id }).lean();
    if (!member) return res.status(404).json({ message: "Family member was not found." });
    return res.json({ message: `${member.fullName} was removed from your family.` });
  } catch (error) {
    return next(error);
  }
};
