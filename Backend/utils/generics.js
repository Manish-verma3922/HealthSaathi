// Cheaper medicines with the same salt and strength ("generic substitutes").
// A listing's salt comes from what the store typed (Medicine.composition) or, when empty,
// from the medicine library (AiMedicine → AiComposition) matched by brand name.
import Medicine, { notExpired } from "../models/Medicine.js";
import AiMedicine from "../ai-assistant/models/AiMedicine.js";
import AiComposition from "../ai-assistant/models/AiComposition.js";
import { compositionKey, medicineNameKey, parseComposition } from "../ai-assistant/services/medicineData.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The library entry for a brand name: exact name first, then the longest name it starts with.
const libraryCompositionFor = async (name) => {
  const key = medicineNameKey(name);
  if (!key) return null;
  let brand = await AiMedicine.findOne({ nameKey: key }).select("composition").lean();
  if (!brand) {
    const firstTwo = key.split(" ").slice(0, 2).join(" ");
    const candidates = await AiMedicine.find({ nameKey: { $regex: `^${escapeRegex(firstTwo)}` } })
      .select("nameKey composition").limit(20).lean();
    brand = candidates.find((item) => key.startsWith(item.nameKey)) ?? candidates[0] ?? null;
  }
  if (!brand?.composition) return null;
  return AiComposition.findById(brand.composition).select("key salts").lean();
};

const readable = (composition) =>
  composition.salts.map((salt) => `${salt.name}${salt.strength ? ` (${salt.strength})` : ""}`).join(" + ");

// Fills in compositionKey for a listing that has none (looked up once, then stored).
export const ensureCompositionKey = async (medicine) => {
  if (medicine.compositionKey) return medicine.compositionKey;
  if (medicine.composition) {
    const key = compositionKey(parseComposition(medicine.composition));
    await Medicine.updateOne({ _id: medicine._id }, { $set: { compositionKey: key } });
    return key;
  }
  const library = await libraryCompositionFor(medicine.name).catch(() => null);
  if (!library) return "";
  await Medicine.updateOne({ _id: medicine._id }, { $set: { compositionKey: library.key, composition: readable(library) } });
  medicine.composition = readable(library);
  return library.key;
};

// Background job: gives listings without a salt one from the library, a batch at a time.
export const backfillCompositionKeys = async (limit = 200) => {
  const pending = await Medicine.find({ compositionKey: "", isActive: true, compositionChecked: { $ne: true } })
    .select("name composition compositionKey").limit(limit).lean();
  for (const medicine of pending) {
    const key = await ensureCompositionKey(medicine);
    if (!key) await Medicine.updateOne({ _id: medicine._id }, { $set: { compositionChecked: true } });
  }
  return pending.length;
};

const LISTING_FIELDS = "name brand price originalPrice packSize composition stockQuantity prescriptionRequired pharmacy image";

// Cheaper in-stock listings of the same medicine, cheapest first. With `pharmacyId`, only that pharmacy.
export const findCheaperListings = async (medicine, { pharmacyId, limit = 5 } = {}) => {
  const key = await ensureCompositionKey(medicine);
  if (!key) return { compositionKey: "", composition: medicine.composition || "", listings: [] };
  const listings = await Medicine.find({
    compositionKey: key,
    _id: { $ne: medicine._id },
    isActive: true,
    stockQuantity: { $gt: 0 },
    price: { $lt: medicine.price },
    ...(pharmacyId && { pharmacy: pharmacyId }),
    ...notExpired(),
  })
    .select(LISTING_FIELDS)
    .populate({ path: "pharmacy", select: "name address city latitude longitude isActive", match: { isActive: true } })
    .sort({ price: 1 })
    .limit(limit * 2)
    .lean();
  return {
    compositionKey: key,
    composition: medicine.composition || "",
    listings: listings.filter((item) => item.pharmacy).slice(0, limit).map((item) => ({
      ...item,
      saving: Math.round((medicine.price - item.price) * 100) / 100,
    })),
  };
};

// The cheapest brands of the same salt sold in India (from the library), for information only.
export const marketBrands = async (key, limit = 4) => {
  if (!key) return [];
  const composition = await AiComposition.findOne({ key }).select("_id").lean();
  if (!composition) return [];
  const brands = await AiMedicine.find({ composition: composition._id, price: { $gt: 0 } })
    .select("name price manufacturer").sort({ price: 1 }).limit(limit).lean();
  return brands.map(({ name, price, manufacturer }) => ({ name, price, manufacturer }));
};
