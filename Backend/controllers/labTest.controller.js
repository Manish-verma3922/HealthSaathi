import mongoose from "mongoose";
import LabTest, { LAB_TEST_CATEGORIES, SAMPLE_TYPES } from "../models/LabTest.js";
import LabOffering from "../models/LabOffering.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import { STARTER_TESTS } from "../data/labTestCatalogue.js";
import { distanceFrom, distanceInKm, getCoordinates } from "../utils/geo.js";
import { findServiceArea, getActiveAreas, publicArea } from "../utils/serviceArea.js";

const TEST_FIELDS = "name slug aliases category description sampleType fastingRequired fastingHours preparation reportTimeHours isPackage includes";
const LAB_FIELDS = "labName labAddress city nablNumber latitude longitude homeCollection rating reviews";
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const queryText = (value) => (typeof value === "string" ? value.trim().slice(0, 80) : "");
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "test";

// Listed labs a visitor can book. With coordinates, only labs in the visitor's
// service area; outside every area the caller answers "not available here".
const bookableLabs = async (coordinates) => {
  const labs = await LabPartnerProfile.find({ isListed: true }).select(LAB_FIELDS).lean();
  if (!coordinates) return { labs, area: null, outside: false };
  const area = await findServiceArea(coordinates);
  if (!area) return { labs: [], area: null, outside: true };
  const inside = labs.filter((lab) =>
    Number.isFinite(lab.latitude) && Number.isFinite(lab.longitude) && distanceInKm(area, lab) <= area.radiusKm);
  return { labs: inside, area, outside: false };
};

const notAvailableHere = async (res, emptyKey) => {
  const areas = await getActiveAreas();
  return res.json({ available: false, serviceArea: null, serviceAreas: areas.map(publicArea), count: 0, [emptyKey]: [] });
};

// ---------- Public catalogue ----------

export const getLabTestCategories = async (_req, res, next) => {
  try {
    const rows = await LabTest.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
    ]);
    const counts = new Map(rows.map((row) => [row._id, row.count]));
    const categories = LAB_TEST_CATEGORIES.filter((id) => counts.has(id)).map((id) => ({ id, count: counts.get(id) }));
    return res.json({ categories });
  } catch (error) {
    return next(error);
  }
};

export const getLabTests = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });

    const filter = { isActive: true };
    const search = queryText(req.query.search);
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: pattern }, { aliases: pattern }];
    }
    if (LAB_TEST_CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    if (req.query.type === "package") filter.isPackage = true;
    if (req.query.type === "test") filter.isPackage = false;

    const { labs, area, outside } = await bookableLabs(coordinates || null);
    if (outside) return notAvailableHere(res, "tests");

    const tests = await LabTest.find(filter)
      .select(TEST_FIELDS)
      .populate({ path: "includes", select: "name", match: { isActive: true } })
      .sort({ isPackage: -1, name: 1 })
      .limit(200)
      .lean();
    const prices = await LabOffering.aggregate([
      { $match: { test: { $in: tests.map((test) => test._id) }, lab: { $in: labs.map((lab) => lab._id) }, isAvailable: true } },
      { $group: { _id: "$test", fromPrice: { $min: "$price" }, labCount: { $sum: 1 } } },
    ]);
    const byTest = new Map(prices.map((row) => [String(row._id), row]));
    const withPrices = tests.map((test) => ({
      ...test,
      fromPrice: byTest.get(String(test._id))?.fromPrice ?? null,
      labCount: byTest.get(String(test._id))?.labCount ?? 0,
    }));
    return res.json({ available: true, serviceArea: area ? publicArea(area) : null, count: withPrices.length, tests: withPrices });
  } catch (error) {
    return next(error);
  }
};

// One test with every bookable lab's price, cheapest first (or nearest when sorted so).
export const getLabTest = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });
    const id = req.params.testId;
    const test = await LabTest.findOne(mongoose.isValidObjectId(id) ? { _id: id, isActive: true } : { slug: String(id).toLowerCase(), isActive: true })
      .select(TEST_FIELDS)
      .populate({ path: "includes", select: "name slug fastingRequired", match: { isActive: true } })
      .lean();
    if (!test) return res.status(404).json({ message: "Test was not found." });

    const { labs, area, outside } = await bookableLabs(coordinates || null);
    const byLab = new Map(labs.map((lab) => [String(lab._id), lab]));
    const offerings = outside
      ? []
      : await LabOffering.find({ test: test._id, lab: { $in: labs.map((lab) => lab._id) }, isAvailable: true })
        .select("lab price mrp homeCollection reportTimeHours")
        .lean();
    const labOptions = offerings.map((offering) => {
      const lab = byLab.get(String(offering.lab));
      return {
        offeringId: offering._id,
        price: offering.price,
        mrp: offering.mrp > offering.price ? offering.mrp : null,
        reportTimeHours: offering.reportTimeHours ?? test.reportTimeHours,
        homeCollection: Boolean(offering.homeCollection && lab.homeCollection?.isAvailable),
        distance: distanceFrom(coordinates || null, lab),
        lab: { _id: lab._id, labName: lab.labName, labAddress: lab.labAddress, city: lab.city, isNabl: Boolean(lab.nablNumber), rating: lab.rating ?? 0, reviews: lab.reviews ?? 0 },
      };
    });
    const sortBy = req.query.sortBy === "distance" ? "distance" : "price";
    labOptions.sort((first, second) =>
      sortBy === "distance"
        ? (first.distance ?? Infinity) - (second.distance ?? Infinity) || first.price - second.price
        : first.price - second.price || (first.distance ?? Infinity) - (second.distance ?? Infinity));

    return res.json({
      test,
      available: !outside,
      serviceArea: area ? publicArea(area) : null,
      labs: labOptions,
    });
  } catch (error) {
    return next(error);
  }
};

// ---------- Admin catalogue ----------

const readTest = (body, { requireAll }) => {
  const update = {};
  const text = (key, max) => {
    if (body[key] === undefined) return null;
    if (typeof body[key] !== "string") return `${key} must be text.`;
    update[key] = body[key].trim().slice(0, max);
    return null;
  };
  for (const [key, max] of [["name", 160], ["description", 2000], ["preparation", 1000]]) {
    const error = text(key, max);
    if (error) return { error };
  }
  if (update.name !== undefined && update.name.length < 2) return { error: "Enter the test name." };
  if (body.aliases !== undefined) {
    const list = Array.isArray(body.aliases) ? body.aliases : String(body.aliases).split(",");
    update.aliases = list.map((alias) => String(alias).trim()).filter(Boolean).slice(0, 15);
  }
  if (body.category !== undefined) {
    if (!LAB_TEST_CATEGORIES.includes(body.category)) return { error: "Choose a valid category." };
    update.category = body.category;
  }
  if (body.sampleType !== undefined) {
    if (!SAMPLE_TYPES.includes(body.sampleType)) return { error: "Choose a valid sample type." };
    update.sampleType = body.sampleType;
  }
  for (const key of ["fastingRequired", "isPackage", "isActive"]) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "boolean") return { error: `${key} must be true or false.` };
    update[key] = body[key];
  }
  for (const [key, min, max] of [["fastingHours", 0, 24], ["reportTimeHours", 1, 720]]) {
    if (body[key] === undefined) continue;
    const value = Number(body[key]);
    if (!Number.isFinite(value) || value < min || value > max) return { error: `${key} must be between ${min} and ${max}.` };
    update[key] = value;
  }
  if (update.fastingRequired === false) update.fastingHours = 0;
  if (body.includes !== undefined) {
    if (!Array.isArray(body.includes) || !body.includes.every((id) => mongoose.isValidObjectId(id))) {
      return { error: "Package tests are invalid." };
    }
    update.includes = [...new Set(body.includes.map(String))];
  }
  if (requireAll && (!update.name || !update.category)) return { error: "Name and category are required." };
  return { update };
};

// Packages may include only existing single tests (not other packages, not itself).
const checkIncludes = async (update, selfId) => {
  if (!update.includes?.length) return null;
  if (selfId && update.includes.includes(String(selfId))) return "A package cannot include itself.";
  const found = await LabTest.countDocuments({ _id: { $in: update.includes }, isPackage: false });
  return found === update.includes.length ? null : "A package can include only single tests from the catalogue.";
};

const uniqueSlug = async (name, exceptId) => {
  const base = slugify(name);
  let slug = base;
  for (let suffix = 2; await LabTest.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }); suffix += 1) {
    slug = `${base}-${suffix}`;
  }
  return slug;
};

export const adminListLabTests = async (req, res, next) => {
  try {
    const filter = {};
    const search = queryText(req.query.search);
    if (search) filter.name = new RegExp(escapeRegex(search), "i");
    if (LAB_TEST_CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    const tests = await LabTest.find(filter).populate("includes", "name").sort({ isPackage: -1, name: 1 }).limit(500).lean();
    return res.json({ count: tests.length, tests, categories: LAB_TEST_CATEGORIES, sampleTypes: SAMPLE_TYPES });
  } catch (error) {
    return next(error);
  }
};

export const adminCreateLabTest = async (req, res, next) => {
  try {
    const { update, error } = readTest(req.body || {}, { requireAll: true });
    if (error) return res.status(400).json({ message: error });
    if (!update.isPackage) update.includes = [];
    const includeError = await checkIncludes(update);
    if (includeError) return res.status(400).json({ message: includeError });
    const test = await LabTest.create({ ...update, slug: await uniqueSlug(update.name) });
    return res.status(201).json({ message: `${test.name} added to the catalogue.`, test });
  } catch (error) {
    return next(error);
  }
};

export const adminUpdateLabTest = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.testId)) return res.status(400).json({ message: "Test identifier is invalid." });
    const { update, error } = readTest(req.body || {}, { requireAll: false });
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(update).length) return res.status(400).json({ message: "Nothing to update." });
    const test = await LabTest.findById(req.params.testId);
    if (!test) return res.status(404).json({ message: "Test was not found." });
    if (update.isPackage === false) update.includes = [];
    const includeError = await checkIncludes(update, test._id);
    if (includeError) return res.status(400).json({ message: includeError });
    // A test that some package includes cannot itself become a package.
    if (update.isPackage === true && !test.isPackage && await LabTest.exists({ includes: test._id })) {
      return res.status(400).json({ message: "This test is part of a package, so it cannot become a package." });
    }
    if (update.name && update.name !== test.name) update.slug = await uniqueSlug(update.name, test._id);
    test.set(update);
    await test.save();
    await test.populate("includes", "name");
    return res.json({ message: "Test updated.", test });
  } catch (error) {
    return next(error);
  }
};

// Adds the common starter tests and packages that are not in the catalogue yet.
// Existing tests (matched by slug) are left exactly as the admin edited them.
export const adminImportStarterTests = async (_req, res, next) => {
  try {
    const existing = new Set((await LabTest.find({ slug: { $in: STARTER_TESTS.map((test) => test.slug) } }).select("slug").lean()).map((test) => test.slug));
    const singles = STARTER_TESTS.filter((test) => !test.isPackage && !existing.has(test.slug));
    if (singles.length) await LabTest.insertMany(singles.map(({ includes: _ignored, ...test }) => test));

    const ids = new Map((await LabTest.find({ isPackage: false }).select("slug").lean()).map((test) => [test.slug, test._id]));
    const packages = STARTER_TESTS.filter((test) => test.isPackage && !existing.has(test.slug)).map((test) => ({
      ...test,
      includes: test.includes.map((slug) => ids.get(slug)).filter(Boolean),
    }));
    if (packages.length) await LabTest.insertMany(packages);

    const added = singles.length + packages.length;
    return res.json({
      message: added ? `Added ${added} tests and packages.` : "The starter tests are already in the catalogue.",
      added,
    });
  } catch (error) {
    return next(error);
  }
};
