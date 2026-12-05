import { attachLicenseInfo, licenseApprovalError } from "./license.controller.js";
import mongoose from "mongoose";
import User from "../models/User.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import { getCoordinates } from "../utils/geo.js";
import { findServiceArea } from "../utils/serviceArea.js";
import { inBackground, notifyAccountVerified } from "../utils/notify.js";

// profileImage lets the admin match the partner's photo with their licence before approving.
const USER_FIELDS = "fullName email mobile profileImage isActive isVerified createdAt";

const findLab = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.labId)) {
    res.status(400).json({ message: "Lab identifier is invalid." });
    return null;
  }
  const lab = await LabPartnerProfile.findById(req.params.labId).populate("user", USER_FIELDS);
  if (!lab?.user) {
    res.status(404).json({ message: "Lab was not found." });
    return null;
  }
  return lab;
};

export const listLabs = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status === "pending") filter.isListed = false;
    if (req.query.status === "approved") filter.isListed = true;
    const labs = await LabPartnerProfile.find(filter)
      .populate("user", USER_FIELDS)
      .sort({ isListed: 1, createdAt: -1 })
      .limit(200)
      .lean();
    return res.json({ count: labs.length, labs: await attachLicenseInfo(labs) });
  } catch (error) {
    return next(error);
  }
};

// Verifies a lab after the admin has checked its license: pins it on the map
// (inside an active service area) and lists it for patients.
export const approveLab = async (req, res, next) => {
  try {
    const pin = getCoordinates(req.body || {});
    if (!pin) return res.status(400).json({ message: "Pick the lab's location on the map." });
    const area = await findServiceArea(pin);
    if (!area) {
      return res.status(422).json({ message: "This location is outside every active service area. Add a service area first." });
    }
    const lab = await findLab(req, res);
    if (!lab) return undefined;
    const licenseError = lab.isListed ? "" : await licenseApprovalError(lab.user._id ?? lab.user);
    if (licenseError) return res.status(422).json({ message: licenseError });

    if (typeof req.body.labAddress === "string" && req.body.labAddress.trim().length >= 8) {
      lab.labAddress = req.body.labAddress.trim().slice(0, 300);
    }
    const wasListed = lab.isListed;
    lab.latitude = pin.latitude;
    lab.longitude = pin.longitude;
    lab.isListed = true;
    lab.verifiedAt = lab.verifiedAt ?? new Date();
    await lab.save();
    await User.updateOne({ _id: lab.user._id }, { $set: { isVerified: true } });
    if (!wasListed) {
      inBackground(notifyAccountVerified(
        lab.user._id,
        `${lab.labName} is now live in ${area.name}. Add your tests and prices to start receiving bookings.`,
      ));
    }
    return res.json({ message: wasListed ? "Lab location updated." : `Lab approved in ${area.name}.`, lab });
  } catch (error) {
    return next(error);
  }
};

export const suspendLab = async (req, res, next) => {
  try {
    const lab = await findLab(req, res);
    if (!lab) return undefined;
    lab.isListed = false;
    await lab.save();
    await User.updateOne({ _id: lab.user._id }, { $set: { isVerified: false } });
    return res.json({ message: "Lab suspended. Patients can no longer book it.", lab });
  } catch (error) {
    return next(error);
  }
};
