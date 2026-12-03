import mongoose from "mongoose";
import DoctorProfile from "../models/DoctorProfile.js";
import { withAvailableNow } from "../utils/instant.js";
import Medicine, { notExpired } from "../models/Medicine.js";
import { expandSearch } from "../utils/searchTerms.js";
import { findCheaperListings, marketBrands } from "../utils/generics.js";
import Pharmacy from "../models/Pharmacy.js";
import PilotStation from "../models/PilotStation.js";
import { distanceFrom, distanceInKm, getCoordinates } from "../utils/geo.js";
import { findServiceArea, getActiveAreas, publicArea } from "../utils/serviceArea.js";
import { mediaUrl, withMedia } from "../utils/media.js";

const PHARMACY_FIELDS = "name address city stationId stationName distance latitude longitude";
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const queryText = (value) => (typeof value === "string" ? value.trim() : "");
const invalidCoordinates = (res) =>
  res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });

const inArea = (area, place) =>
  Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude) && distanceInKm(area, place) <= area.radiusKm;

// With visitor coordinates, resolves the service area they are in. Responds with
// an "unavailable" payload (and returns null) when they are outside every area.
const resolveVisitorArea = async (coordinates, res, emptyKey) => {
  const area = await findServiceArea(coordinates);
  if (area) return area;
  const areas = await getActiveAreas();
  res.json({
    available: false,
    serviceArea: null,
    serviceAreas: areas.map(publicArea),
    count: 0,
    [emptyKey]: [],
  });
  return null;
};

const byDistanceThenName = (first, second) =>
  (first.distance ?? Infinity) - (second.distance ?? Infinity) || first.name.localeCompare(second.name);

export const getDoctors = async (req, res, next) => {
  try {
    const filter = { isListed: true };
    const search = queryText(req.query.search);
    const specialization = queryText(req.query.specialization);
    if (search) {
      const safe = new RegExp(escapeRegex(search.slice(0, 80)), "i");
      filter.$or = [{ name: safe }, { specialization: safe }];
    }
    if (specialization) filter.specialization = specialization;

    const sortOptions = {
      "fee-low": { consultationFee: 1 },
      "fee-high": { consultationFee: -1 },
      "experience-low": { experience: 1 },
      "experience-high": { experience: -1 },
      rating: { rating: -1, reviewCount: -1 },
    };
    const doctors = await DoctorProfile.find(filter)
      .select("name profileImage specialization qualification experience consultationFee clinicName rating reviewCount isDemo instantAvailable instantSeenAt")
      .sort(sortOptions[req.query.sortBy] || { name: 1 })
      .limit(100)
      .lean();
    // Doctors who are online right now come first; the chosen order is kept within each group.
    const listed = doctors.map(withAvailableNow).map(withMedia(req, "doctor", "profileImage"));
    const ordered = [...listed.filter((doctor) => doctor.isAvailableNow), ...listed.filter((doctor) => !doctor.isAvailableNow)];
    return res.json({ count: ordered.length, doctors: ordered });
  } catch (error) {
    return next(error);
  }
};

export const getDoctor = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.doctorId)) {
      return res.status(400).json({ message: "Doctor identifier is invalid." });
    }
    const doctor = await DoctorProfile.findOne({ _id: req.params.doctorId, isListed: true })
      .select("name profileImage specialization qualification registrationNumber experience consultationFee clinicName clinicAddress about languages availability rating reviewCount isDemo instantAvailable instantSeenAt")
      .lean();
    if (!doctor) return res.status(404).json({ message: "Doctor was not found." });
    return res.json({ doctor: withMedia(req, "doctor", "profileImage")(withAvailableNow(doctor)) });
  } catch (error) {
    return next(error);
  }
};

export const getMedicines = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return invalidCoordinates(res);

    // Expired stock is never shown to patients.
    const filter = { isActive: true, $and: [notExpired()] };
    const search = queryText(req.query.search);
    const category = queryText(req.query.category);
    const storeId = queryText(req.query.storeId);
    if (search) {
      // "बुखार की दवा" / "sir dard ki goli" also search for "fever", "paracetamol"…
      const terms = expandSearch(search.slice(0, 80));
      const patterns = terms.map((term) => new RegExp(escapeRegex(term), "i"));
      filter.$and.push({ $or: patterns.flatMap((safe) => [{ name: safe }, { brand: safe }, { category: safe }, { composition: safe }]) });
    }
    if (category && category !== "All") filter.category = category;
    if (storeId) {
      if (!mongoose.isValidObjectId(storeId)) return res.status(400).json({ message: "Pharmacy identifier is invalid." });
      filter.pharmacy = storeId;
    }
    const maxPrice = Number(req.query.maxPrice);
    if (req.query.maxPrice !== undefined && Number.isFinite(maxPrice)) filter.price = { $lte: maxPrice };
    if (req.query.inStock === "true") filter.stockQuantity = { $gt: 0 };

    const area = coordinates ? await resolveVisitorArea(coordinates, res, "medicines") : null;
    if (coordinates && !area) return undefined;

    const medicines = await Medicine.find(filter)
      .populate("pharmacy", PHARMACY_FIELDS)
      .sort({ name: 1 })
      .limit(area ? 300 : 100)
      .lean();
    const nearby = medicines
      .filter((medicine) => medicine.pharmacy && (!area || inArea(area, medicine.pharmacy)))
      .map((medicine) => ({
        ...medicine,
        image: mediaUrl(req, "medicine", medicine._id, medicine.image),
        distance: distanceFrom(coordinates, medicine.pharmacy),
      }));
    const maxDistance = req.query.maxDistance === "any" ? null : Number(req.query.maxDistance);
    const filtered = (coordinates && Number.isFinite(maxDistance)
      ? nearby.filter((medicine) => medicine.distance === null || medicine.distance <= maxDistance)
      : nearby
    ).sort(byDistanceThenName).slice(0, 100);
    return res.json({
      available: true,
      serviceArea: publicArea(area),
      count: filtered.length,
      medicines: filtered,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMedicine = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({ message: "Medicine identifier is invalid." });
    }
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return invalidCoordinates(res);

    const medicine = await Medicine.findOne({ _id: req.params.medicineId, isActive: true, ...notExpired() })
      .populate("pharmacy", PHARMACY_FIELDS)
      .lean();
    if (!medicine) return res.status(404).json({ message: "Medicine was not found." });
    return res.json({
      medicine: {
        ...medicine,
        image: mediaUrl(req, "medicine", medicine._id, medicine.image),
        distance: distanceFrom(coordinates, medicine.pharmacy),
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Every in-stock listing of the same medicine, nearest pharmacy first.
export const getMedicineAvailability = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({ message: "Medicine identifier is invalid." });
    }
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return invalidCoordinates(res);
    const medicine = await Medicine.findOne({ _id: req.params.medicineId, isActive: true }).select("name").lean();
    if (!medicine) return res.status(404).json({ message: "Medicine was not found." });

    const area = coordinates ? await resolveVisitorArea(coordinates, res, "listings") : null;
    if (coordinates && !area) return undefined;

    const sameName = new RegExp(`^${escapeRegex(medicine.name)}$`, "i");
    const listings = await Medicine.find({ name: sameName, isActive: true, stockQuantity: { $gt: 0 }, ...notExpired() })
      .select("name price originalPrice stockQuantity prescriptionRequired pharmacy")
      .populate({ path: "pharmacy", select: PHARMACY_FIELDS, match: { isActive: true } })
      .limit(100)
      .lean();
    const nearby = listings
      .filter((listing) => listing.pharmacy && (!area || inArea(area, listing.pharmacy)))
      .map((listing) => ({ ...listing, distance: distanceFrom(coordinates, listing.pharmacy) }))
      .sort(byDistanceThenName);
    return res.json({
      available: true,
      serviceArea: publicArea(area),
      count: nearby.length,
      listings: nearby,
    });
  } catch (error) {
    return next(error);
  }
};

// Cheaper medicines with the same salt and strength. Nearby ones (in the visitor's service area)
// come first; the cheapest brands sold in India are added for information.
export const getMedicineAlternatives = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.medicineId)) {
      return res.status(400).json({ message: "Medicine identifier is invalid." });
    }
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return invalidCoordinates(res);
    const medicine = await Medicine.findOne({ _id: req.params.medicineId, isActive: true })
      .select("name price composition compositionKey pharmacy").lean();
    if (!medicine) return res.status(404).json({ message: "Medicine was not found." });
    const area = coordinates ? await findServiceArea(coordinates) : null;
    const { compositionKey, composition, listings } = await findCheaperListings(medicine, { limit: 10 });
    const nearby = listings
      .filter((listing) => !area || inArea(area, listing.pharmacy))
      .map((listing) => ({
        ...listing,
        image: mediaUrl(req, "medicine", listing._id, listing.image),
        distance: distanceFrom(coordinates, listing.pharmacy),
        samePharmacy: String(listing.pharmacy._id) === String(medicine.pharmacy),
      }))
      .sort((a, b) => Number(b.samePharmacy) - Number(a.samePharmacy) || a.price - b.price)
      .slice(0, 5);
    return res.json({
      composition: composition || medicine.composition || "",
      alternatives: nearby,
      marketBrands: await marketBrands(compositionKey),
    });
  } catch (error) {
    return next(error);
  }
};

// For the cart: { medicineIds: [...] } → the best cheaper swap from the same pharmacy for each.
export const getCartAlternatives = async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.medicineIds) ? req.body.medicineIds.filter((id) => mongoose.isValidObjectId(id)).slice(0, 20) : [];
    const medicines = await Medicine.find({ _id: { $in: ids }, isActive: true })
      .select("name price composition compositionKey pharmacy").lean();
    const swaps = {};
    for (const medicine of medicines) {
      const { listings } = await findCheaperListings(medicine, { pharmacyId: medicine.pharmacy, limit: 1 });
      if (listings[0]) {
        const { pharmacy, ...best } = listings[0];
        swaps[medicine._id] = { ...best, image: mediaUrl(req, "medicine", best._id, best.image), pharmacy: pharmacy._id };
      }
    }
    return res.json({ swaps });
  } catch (error) {
    return next(error);
  }
};

export const getCategories = async (_req, res, next) => {
  try {
    const categories = await Medicine.distinct("category", { isActive: true, ...notExpired() });
    return res.json({ categories: categories.sort((a, b) => a.localeCompare(b)) });
  } catch (error) {
    return next(error);
  }
};

export const getPharmacies = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return invalidCoordinates(res);

    const filter = { isActive: true };
    const stationId = queryText(req.query.stationId);
    if (stationId) filter.stationId = stationId;

    const area = coordinates ? await resolveVisitorArea(coordinates, res, "pharmacies") : null;
    if (coordinates && !area) return undefined;

    const pharmacies = await Pharmacy.find(filter).select("-owner").sort({ name: 1 }).limit(200).lean();
    const located = pharmacies
      .filter((pharmacy) => !area || inArea(area, pharmacy))
      .map((pharmacy) => ({
        ...pharmacy,
        image: mediaUrl(req, "pharmacy", pharmacy._id, pharmacy.image),
        // `distance` is from the visitor when coordinates are supplied, otherwise
        // from the pilot station; `stationDistance` is always from the station.
        distance: coordinates ? distanceFrom(coordinates, pharmacy) : pharmacy.distance ?? null,
        stationDistance: pharmacy.distance ?? null,
      }))
      .sort((first, second) => (first.distance ?? Infinity) - (second.distance ?? Infinity));
    return res.json({
      available: true,
      serviceArea: publicArea(area),
      count: located.length,
      pharmacies: located,
    });
  } catch (error) {
    return next(error);
  }
};

export const getPilotStations = async (_req, res, next) => {
  try {
    const stations = await PilotStation.find({ isActive: true }).sort({ name: 1 }).lean();
    return res.json({ count: stations.length, stations });
  } catch (error) {
    return next(error);
  }
};
