export const pharmacies = [
  {
    _id: "64a000000000000000000001",
    name: "Gorakhpur Care Pharmacy",
    address: "Gorakhpur Junction area",
    stationId: "gorakhpur",
    stationName: "Gorakhpur Junction",
    distance: 1.4,
    isDemo: true,
  },
  {
    _id: "64a000000000000000000002",
    name: "City Medical Hall",
    address: "Gorakhpur Junction area",
    stationId: "gorakhpur",
    stationName: "Gorakhpur Junction",
    distance: 2.8,
    isDemo: true,
  },
  {
    _id: "64a000000000000000000003",
    name: "Charbagh Wellness Pharmacy",
    address: "Lucknow Charbagh area",
    stationId: "lucknow",
    stationName: "Lucknow Charbagh",
    distance: 1.2,
    isDemo: true,
  },
];

export const medicines = [
  {
    _id: "64b000000000000000000001",
    name: "Azithromycin 500mg",
    brand: "Health Saathi",
    category: "Antibiotics",
    price: 120,
    originalPrice: 150,
    packSize: "3 tablets",
    rating: 4.6,
    reviews: 80,
    image: "",
    prescriptionRequired: true,
    stockQuantity: 20,
    distance: 1.4,
    description: "Sample prescription medicine listing.",
    pharmacy: pharmacies[0],
    stationId: "gorakhpur",
    isDemo: true,
  },
  {
    _id: "64b000000000000000000002",
    name: "Paracetamol 500mg",
    brand: "Health Saathi",
    category: "Pain Relief",
    price: 70,
    originalPrice: 90,
    packSize: "10 tablets",
    rating: 4.5,
    reviews: 100,
    image: "",
    prescriptionRequired: false,
    stockQuantity: 12,
    distance: 2.8,
    description: "Sample medicine listing.",
    pharmacy: pharmacies[1],
    stationId: "gorakhpur",
    isDemo: true,
  },
  {
    _id: "64b000000000000000000003",
    name: "Cetirizine 10mg",
    brand: "Health Saathi",
    category: "Cold & Fever",
    price: 55,
    originalPrice: 65,
    packSize: "10 tablets",
    rating: 4.4,
    reviews: 65,
    image: "",
    prescriptionRequired: false,
    stockQuantity: 8,
    distance: 2.8,
    description: "Sample medicine listing.",
    pharmacy: pharmacies[1],
    stationId: "gorakhpur",
    isDemo: true,
  },
];

export const serviceAreas = [
  { areaId: "gorakhpur", name: "Gorakhpur", state: "Uttar Pradesh", radiusKm: 15 },
  { areaId: "lucknow", name: "Lucknow", state: "Uttar Pradesh", radiusKm: 20 },
];

export const doctors = [{
  _id: "64c000000000000000000001",
  name: "Dr. Asha Verma",
  profileImage: "",
  specialization: "Cardiologist",
  qualification: "MBBS, MD",
  experience: 12,
  consultationFee: 700,
}];

export const pilotStations = [
  {
    stationId: "gorakhpur",
    name: "Gorakhpur Junction",
    latitude: 26.7606,
    longitude: 83.3732,
  },
  {
    stationId: "lucknow",
    name: "Lucknow Charbagh",
    latitude: 26.8318,
    longitude: 80.9211,
  },
];

export const setupApiFixtures = (api) => {
  api.get.mockImplementation((path) => {
    if (path.startsWith("/medicines/categories")) {
      return Promise.resolve({
        categories: ["Antibiotics", "Cold & Fever", "Pain Relief"],
      });
    }
    if (path.startsWith("/medicines?")) {
      const query = new URLSearchParams(path.split("?")[1]);
      let results = [...medicines];
      if (query.has("storeId")) {
        results = results.filter(
          (item) => item.pharmacy._id === query.get("storeId"),
        );
      }
      if (query.has("category")) {
        results = results.filter((item) => item.category === query.get("category"));
      }
      if (query.has("search")) {
        const search = query.get("search").toLowerCase();
        results = results.filter((item) => item.name.toLowerCase().includes(search));
      }
      if (query.has("maxPrice")) {
        results = results.filter((item) => item.price <= Number(query.get("maxPrice")));
      }
      if (query.get("inStock") === "true") {
        results = results.filter((item) => item.stockQuantity > 0);
      }
      return Promise.resolve({ medicines: results });
    }
    if (/^\/medicines\/[^/?]+\/availability/.test(path)) {
      const medicineId = path.split("/")[2];
      const medicine = medicines.find((item) => item._id === medicineId);
      return Promise.resolve({
        available: true,
        listings: medicines
          .filter((item) => item.name === medicine?.name && item.stockQuantity > 0)
          .map((item) => ({ ...item, distance: item.distance })),
      });
    }
    if (path.startsWith("/service-areas/check")) {
      // Coordinates north of latitude 28 (e.g. Delhi) are outside the sample service areas.
      const latitude = Number(new URLSearchParams(path.split("?")[1]).get("latitude"));
      const available = latitude < 28;
      return Promise.resolve({
        available,
        serviceArea: available ? serviceAreas[0] : null,
        serviceAreas,
      });
    }
    if (path.startsWith("/medicines/")) {
      const medicineId = path.split("?")[0].slice("/medicines/".length);
      const medicine = medicines.find((item) => item._id === medicineId);
      return medicine
        ? Promise.resolve({ medicine })
        : Promise.reject(new Error("Medicine was not found."));
    }
    if (path.startsWith("/pharmacies")) {
      const latitude = Number(new URLSearchParams(path.split("?")[1] || "").get("latitude"));
      if (latitude >= 28) return Promise.resolve({ available: false, pharmacies: [], serviceAreas });
      return Promise.resolve({ available: true, pharmacies });
    }
    if (path.startsWith("/pilot-stations")) {
      return Promise.resolve({ stations: pilotStations });
    }
    if (/^\/doctors\/[^/]+\/slots/.test(path)) {
      // Two morning slots on any requested day; the second is already booked.
      const date = new URLSearchParams(path.split("?")[1]).get("date");
      return Promise.resolve({
        date,
        hasSchedule: true,
        slots: [
          { startsAt: `${date}T04:30:00.000Z`, isAvailable: true },
          { startsAt: `${date}T04:50:00.000Z`, isAvailable: false },
        ],
      });
    }
    if (path.startsWith("/doctors")) {
      const query = new URLSearchParams(path.split("?")[1] || "");
      const search = query.get("search")?.toLowerCase();
      return Promise.resolve({
        doctors: search
          ? doctors.filter((doctor) =>
              `${doctor.name} ${doctor.specialization}`.toLowerCase().includes(search),
            )
          : doctors,
      });
    }
    return Promise.reject(new Error(`Unexpected API request: ${path}`));
  });
};
