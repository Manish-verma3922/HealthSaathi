import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import DoctorProfile from "../models/DoctorProfile.js";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import PilotStation from "../models/PilotStation.js";
import ServiceArea from "../models/ServiceArea.js";
import User from "../models/User.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";

// Demo store and delivery-partner logins share this password (override with SEED_DEMO_PASSWORD).
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "HealthSaathi@123";

// Delivery happens only inside these circles.
const serviceAreas = [
  { areaId: "gorakhpur", name: "Gorakhpur", state: "Uttar Pradesh", latitude: 26.7606, longitude: 83.3732, radiusKm: 15 },
  { areaId: "lucknow", name: "Lucknow", state: "Uttar Pradesh", latitude: 26.8467, longitude: 80.9462, radiusKm: 20 },
];

const deliveryPartners = [
  { email: "rider.gorakhpur@demo.healthsaathi.in", mobile: "9000000101", fullName: "Ravi (demo rider)", city: "Gorakhpur", pincode: "273001", license: "DEMO-DL-GKP-01", vehicleNumber: "UP53AB1234", latitude: 26.7700, longitude: 83.3700 },
  { email: "rider.lucknow@demo.healthsaathi.in", mobile: "9000000102", fullName: "Aman (demo rider)", city: "Lucknow", pincode: "226001", license: "DEMO-DL-LKO-01", vehicleNumber: "UP32CD5678", latitude: 26.8400, longitude: 80.9300 },
];

const stations = [
  { stationId: "gorakhpur", name: "Gorakhpur Junction", latitude: 26.7606, longitude: 83.3732 },
  { stationId: "lucknow", name: "Lucknow Charbagh", latitude: 26.8318, longitude: 80.9211 },
];

// `distance` is the approximate road distance in km from the pharmacy to its pilot station.
const pharmacies = [
  { key: "gkp-1", name: "Gorakhpur Care Pharmacy", ownerName: "Sample owner", city: "Gorakhpur", stationId: "gorakhpur", stationName: "Gorakhpur Junction", distance: 1.4, latitude: 26.7660, longitude: 83.3640, rating: 4.6, reviews: 212 },
  { key: "gkp-2", name: "City Medical Hall", ownerName: "Sample owner", city: "Gorakhpur", stationId: "gorakhpur", stationName: "Gorakhpur Junction", distance: 2.8, latitude: 26.7480, longitude: 83.3920, rating: 4.4, reviews: 148 },
  { key: "gkp-3", name: "Sanjeevani Pharmacy", ownerName: "Sample owner", city: "Gorakhpur", stationId: "gorakhpur", stationName: "Gorakhpur Junction", distance: 4.6, latitude: 26.7850, longitude: 83.3990, rating: 4.3, reviews: 96 },
  { key: "lko-1", name: "Charbagh Wellness Pharmacy", ownerName: "Sample owner", city: "Lucknow", stationId: "lucknow", stationName: "Lucknow Charbagh", distance: 1.2, latitude: 26.8380, longitude: 80.9160, rating: 4.7, reviews: 260 },
  { key: "lko-2", name: "Aminabad Medical Store", ownerName: "Sample owner", city: "Lucknow", stationId: "lucknow", stationName: "Lucknow Charbagh", distance: 3.1, latitude: 26.8440, longitude: 80.9330, rating: 4.5, reviews: 174 },
  { key: "lko-3", name: "Hazratganj Pharmacy", ownerName: "Sample owner", city: "Lucknow", stationId: "lucknow", stationName: "Lucknow Charbagh", distance: 5.3, latitude: 26.8560, longitude: 80.9460, rating: 4.2, reviews: 88 },
];

const doctors = [
  ["Dr. Rahul Sharma", "Cardiologist", "MBBS, MD Cardiology", 12, 800, "1612349317150-e413f6a5b16d"],
  ["Dr. Priya Verma", "Dermatologist", "MBBS, MD Dermatology", 8, 600, "1559839734-2b71ea197ec2"],
  ["Dr. Amit Singh", "Neurologist", "MBBS, DM Neurology", 15, 1000, "1622253692010-333f2da6031d"],
  ["Dr. Neha Kapoor", "Gynecologist", "MBBS, MS OBGYN", 10, 700, "1594824476967-48c8b964273f"],
  ["Dr. Vivek Mehta", "Orthopedic Surgeon", "MBBS, MS Orthopedics", 14, 900, "1618498082410-b4aa22193b38"],
  ["Dr. Ananya Rao", "Pediatrician", "MBBS, MD Pediatrics", 9, 650, "1594824476967-48c8b964273f"],
  ["Dr. Arjun Malhotra", "General Physician", "MBBS, MD Medicine", 11, 500, "1582750433449-648ed127bb54"],
  ["Dr. Sneha Gupta", "ENT Specialist", "MBBS, MS ENT", 7, 550, "1527613426441-4da17471b66d"],
].map(([name, specialization, qualification, experience, consultationFee, imageId], index) => ({
  name,
  registrationNumber: `DEMO-DOCTOR-${String(index + 1).padStart(3, "0")}`,
  specialization,
  qualification,
  experience,
  consultationFee,
  clinicName: `${name.replace("Dr. ", "")} Clinic (sample)`,
  clinicAddress: "Sample clinic address",
  profileImage: `https://images.unsplash.com/photo-${imageId}?auto=format&fit=crop&w=800&q=80`,
  // Monday–Saturday, 10:00–13:00 and 17:00–20:00 IST, 20-minute slots.
  availability: {
    slotMinutes: 20,
    weekly: [1, 2, 3, 4, 5, 6].flatMap((day) => [
      { day, start: "10:00", end: "13:00" },
      { day, start: "17:00", end: "20:00" },
    ]),
  },
  isListed: true,
  isDemo: true,
}));

const images = {
  tablets: "1584308666744-24d5c474f2ae",
  strip: "1631549916768-4119b2e5f926",
  pills: "1471864190281-a93a3070b6de",
  capsules: "1607619056574-7b8d3ee536b2",
  pack: "1585435557343-3b092031a831",
  bottle: "1559757175-0eb30cd8c063",
};

// [name, brand, category, price, originalPrice, rating, reviews, pharmacyKey, stock, prescriptionRequired, image, packSize]
const medicines = [
  ["Paracetamol 500mg", "Cipla", "Pain Relief", 35, 42, 4.7, 128, "gkp-1", 40, false, "tablets", "10 tablets"],
  ["Dolo 650", "Micro Labs", "Cold & Fever", 32, 38, 4.8, 215, "gkp-1", 32, false, "strip", "15 tablets"],
  ["Azithromycin 500mg", "Azista", "Antibiotics", 85, 100, 4.4, 68, "gkp-1", 10, true, "pack", "3 tablets"],
  ["Volini Gel", "Sun Pharma", "Pain Relief", 145, 165, 4.5, 89, "gkp-1", 0, false, "bottle", "30 g tube"],
  ["Cetirizine 10mg", "Dr. Reddy's", "Cold & Fever", 25, 30, 4.5, 94, "gkp-2", 24, false, "pills", "10 tablets"],
  ["Metformin 500mg", "USV", "Diabetes", 48, 55, 4.3, 57, "gkp-2", 30, true, "tablets", "20 tablets"],
  ["ORS Electrolyte", "FDC", "Digestive Care", 22, 25, 4.6, 140, "gkp-2", 50, false, "pack", "21 g sachet"],
  ["Multivitamin Daily", "Supradyn", "Vitamins", 55, 62, 4.4, 77, "gkp-3", 25, false, "capsules", "15 tablets"],
  ["Calamine Lotion", "Lacto", "Skin Care", 110, 125, 4.3, 64, "gkp-3", 14, false, "bottle", "100 ml"],
  ["Vitamin D3", "HealthKart", "Vitamins", 180, 220, 4.6, 176, "lko-1", 18, false, "capsules", "60 capsules"],
  ["Digene Gel", "Abbott", "Digestive Care", 120, 135, 4.6, 102, "lko-1", 20, false, "bottle", "200 ml"],
  ["Crocin Advance", "GSK", "Pain Relief", 30, 34, 4.6, 190, "lko-1", 36, false, "strip", "15 tablets"],
  ["Ecosprin 75mg", "USV", "Heart Care", 15, 18, 4.5, 83, "lko-2", 40, true, "pills", "14 tablets"],
  ["Vicks Action 500", "P&G", "Cold & Fever", 45, 50, 4.4, 121, "lko-2", 28, false, "strip", "10 tablets"],
  ["Moisturising Cream", "Cetaphil", "Skin Care", 260, 299, 4.7, 98, "lko-2", 12, false, "bottle", "100 g"],
  ["Vitamin C 500mg", "Limcee", "Vitamins", 28, 32, 4.5, 156, "lko-3", 45, false, "tablets", "15 tablets"],
  ["Pan 40", "Alkem", "Digestive Care", 95, 110, 4.4, 73, "lko-3", 22, true, "pack", "15 tablets"],
  // Common medicines stocked at several pharmacies, so "nearest store with stock" has choices.
  ["Paracetamol 500mg", "Cipla", "Pain Relief", 34, 42, 4.7, 128, "gkp-2", 25, false, "tablets", "10 tablets"],
  ["Paracetamol 500mg", "Cipla", "Pain Relief", 36, 42, 4.7, 128, "gkp-3", 0, false, "tablets", "10 tablets"],
  ["Paracetamol 500mg", "Cipla", "Pain Relief", 35, 42, 4.7, 128, "lko-1", 30, false, "tablets", "10 tablets"],
  ["Paracetamol 500mg", "Cipla", "Pain Relief", 33, 42, 4.7, 128, "lko-3", 15, false, "tablets", "10 tablets"],
  ["Dolo 650", "Micro Labs", "Cold & Fever", 31, 38, 4.8, 215, "gkp-3", 20, false, "strip", "15 tablets"],
  ["Dolo 650", "Micro Labs", "Cold & Fever", 32, 38, 4.8, 215, "lko-2", 26, false, "strip", "15 tablets"],
  ["Cetirizine 10mg", "Dr. Reddy's", "Cold & Fever", 26, 30, 4.5, 94, "lko-1", 18, false, "pills", "10 tablets"],
  ["Vitamin D3", "HealthKart", "Vitamins", 175, 220, 4.6, 176, "gkp-1", 12, false, "capsules", "60 capsules"],
  ["ORS Electrolyte", "FDC", "Digestive Care", 22, 25, 4.6, 140, "lko-3", 40, false, "pack", "21 g sachet"],
].map(([name, brand, category, price, originalPrice, rating, reviews, pharmacyKey, stockQuantity, prescriptionRequired, image, packSize]) => ({
  name, brand, category, price, originalPrice, rating, reviews, pharmacyKey, stockQuantity, prescriptionRequired, packSize,
  image: `https://images.unsplash.com/photo-${images[image]}?auto=format&fit=crop&w=500&q=80`,
}));

// Creates the account once (so its password is hashed) and leaves existing ones alone.
const ensureUser = async ({ email, mobile, fullName, role }) => {
  const existing = await User.findOne({ email });
  if (existing) return existing;
  return User.create({ email, mobile, fullName, role, password: DEMO_PASSWORD, isVerified: true });
};

const seed = async () => {
  await connectDB();
  const pharmacyByKey = new Map();
  const demoLogins = [];

  for (const area of serviceAreas) {
    await ServiceArea.updateOne({ areaId: area.areaId }, { $set: { ...area, isActive: true } }, { upsert: true });
  }

  for (const station of stations) {
    await PilotStation.updateOne(
      { stationId: station.stationId },
      { $set: { ...station, isActive: true } },
      { upsert: true },
    );
  }

  for (const pharmacy of pharmacies) {
    const { key, ...fields } = pharmacy;
    const saved = await Pharmacy.findOneAndUpdate(
      { name: fields.name },
      { $set: { ...fields, address: `${fields.stationName} area, ${fields.city} · sample location`, isActive: true, isDemo: true } },
      { upsert: true, returnDocument: "after", runValidators: true },
    );
    pharmacyByKey.set(key, saved);

    const owner = await ensureUser({
      email: `store.${key}@demo.healthsaathi.in`,
      mobile: `90000002${String(pharmacies.indexOf(pharmacy) + 1).padStart(2, "0")}`,
      fullName: `${fields.name} (demo owner)`,
      role: "medical_store",
    });
    await MedicalStoreProfile.updateOne(
      { user: owner._id },
      {
        $set: {
          storeName: fields.name,
          drugLicenseNumber: `DEMO-DRUG-${key.toUpperCase()}`,
          storeAddress: saved.address,
          city: fields.city,
          state: "Uttar Pradesh",
          pincode: fields.city === "Lucknow" ? "226001" : "273001",
          isListed: true,
        },
      },
      { upsert: true, runValidators: true },
    );
    await Pharmacy.updateOne({ _id: saved._id }, { $set: { owner: owner._id, phone: owner.mobile } });
    demoLogins.push(`store   ${owner.email}`);
  }

  for (const rider of deliveryPartners) {
    const user = await ensureUser({ email: rider.email, mobile: rider.mobile, fullName: rider.fullName, role: "delivery_boy" });
    await DeliveryBoyProfile.updateOne(
      { user: user._id },
      {
        $set: {
          address: `${rider.city} sample address`,
          city: rider.city,
          state: "Uttar Pradesh",
          pincode: rider.pincode,
          drivingLicenseNumber: rider.license,
          vehicleType: "bike",
          vehicleNumber: rider.vehicleNumber,
          isApproved: true,
        },
        $setOnInsert: {
          isOnline: false,
          currentLocation: { latitude: rider.latitude, longitude: rider.longitude, updatedAt: new Date() },
        },
      },
      { upsert: true, runValidators: true },
    );
    demoLogins.push(`rider   ${user.email}`);
  }

  for (const doctor of doctors) {
    await DoctorProfile.updateOne(
      { registrationNumber: doctor.registrationNumber },
      { $set: doctor },
      { upsert: true, runValidators: true },
    );
  }

  for (const medicine of medicines) {
    const { pharmacyKey, ...fields } = medicine;
    const pharmacy = pharmacyByKey.get(pharmacyKey);
    await Medicine.updateOne(
      { name: fields.name, pharmacy: pharmacy._id },
      {
        $set: {
          ...fields,
          pharmacy: pharmacy._id,
          description: `${fields.name} sample catalogue listing. Always check the package label and ask a qualified healthcare professional when unsure.`,
          isActive: true,
          isDemo: true,
        },
      },
      { upsert: true, runValidators: true },
    );
  }

  // Older seeds stored copies of pharmacy location on each medicine; distance is now computed per request.
  await Medicine.collection.updateMany({}, { $unset: { stationId: "", distance: "" } });

  console.log(`Seeded ${serviceAreas.length} service areas, ${stations.length} stations, ${pharmacies.length} pharmacies, ${doctors.length} doctors and ${medicines.length} medicine listings.`);
  console.log(`\nDemo logins (password: ${process.env.SEED_DEMO_PASSWORD ? "SEED_DEMO_PASSWORD" : DEMO_PASSWORD}):`);
  for (const login of demoLogins) console.log(`  ${login}`);
};

seed()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
