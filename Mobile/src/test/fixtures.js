// Sample API replies shaped like the real backend's (see Backend/controllers).
const iso = (offsetHours = 24) => new Date(Date.now() + offsetHours * 3_600_000).toISOString();

export const pharmacy = { _id: "p1", name: "Sharma Medicals", address: "MG Road", city: "Lucknow", phone: "9000000001", latitude: 26.85, longitude: 80.95 };

export const medicine = {
  _id: "m1", name: "Paracetamol 650", brand: "Calpol", category: "Pain Relief", packSize: "Strip of 15",
  price: 30, originalPrice: 40, stockQuantity: 12, prescriptionRequired: false, description: "For fever and pain.",
  pharmacy, distance: 1.2,
};

export const order = {
  _id: "o1aaaaaaaaaaaaaaaaaaaaaa", status: "assigned", createdAt: iso(-2), pharmacy, deliveryCode: "4821",
  items: [{ medicine: "m1", name: "Paracetamol 650", quantity: 2, unitPrice: 30, lineTotal: 60 }],
  subtotal: 60, deliveryFee: 30, total: 90, paymentMethod: "cod", paymentStatus: "unpaid",
  delivery: { mode: "address", address: "12 Hazratganj, Lucknow", destination: { latitude: 26.86, longitude: 80.94 } },
  customer: { fullName: "Asha Verma", mobile: "9000000002" },
  deliveryPartner: { fullName: "Ravi Rider", mobile: "9000000003" },
};

export const tracking = {
  status: "assigned",
  store: { latitude: 26.85, longitude: 80.95, name: pharmacy.name, address: pharmacy.address, phone: pharmacy.phone },
  destination: { latitude: 26.86, longitude: 80.94, label: "12 Hazratganj" },
  rider: { name: "Ravi Rider", mobile: "9000000003", vehicle: "bike · UP32 AB 1234", location: { latitude: 26.852, longitude: 80.948 }, isLive: true },
  route: { coordinates: [[26.852, 80.948], [26.86, 80.94]], distanceKm: 2.1, durationMinutes: 9 },
};

export const doctor = {
  _id: "d1", name: "Dr. Meera Gupta", specialization: "General Physician", qualification: "MBBS, MD", experience: 12,
  consultationFee: 400, clinicName: "Gupta Clinic", clinicAddress: "Aliganj", rating: 4.6, reviewCount: 18,
  about: "Family physician.", languages: ["Hindi", "English"], isAvailableNow: true,
};

export const appointment = {
  _id: "a1", status: "confirmed", scheduledAt: iso(5), consultationMode: "online", fee: 400, doctor,
  patientName: "Asha Verma", patient: { fullName: "Asha Verma", mobile: "9000000002" }, patientNote: "Fever since 2 days",
};

export const labTest = {
  _id: "t1", name: "Complete Blood Count", category: "blood", sampleType: "blood", reportTimeHours: 24,
  fastingRequired: false, isPackage: false, includes: [], fromPrice: 299, labCount: 2, description: "Checks blood cells.",
};

export const labOption = {
  offeringId: "off1", price: 299, mrp: 450, reportTimeHours: 24, homeCollection: true, distance: 3.4,
  lab: { _id: "lab1", labName: "City Diagnostics", labAddress: "Gomti Nagar", city: "Lucknow", isNabl: true },
};

export const labBooking = {
  _id: "lb1", status: "confirmed", scheduledAt: iso(20), collectionType: "home", address: "12 Hazratganj, Lucknow",
  items: [{ test: "t1", name: "Complete Blood Count", price: 299 }], total: 349, paymentStatus: "unpaid", paymentMethod: "cod",
  lab: { labName: "City Diagnostics" }, patientName: "Asha Verma", patient: { fullName: "Asha Verma", mobile: "9000000002" }, hasReport: false,
};

export const ambulanceBooking = {
  _id: "b1", status: "accepted", isEmergency: true, ambulanceType: "any", createdAt: iso(-0.2), pickupCode: "7731",
  fare: { estimate: 650 }, paymentStatus: "unpaid", paymentMethod: "cod",
  tracking: {
    pickup: { latitude: 26.86, longitude: 80.94, address: "12 Hazratganj" },
    destination: { latitude: 26.87, longitude: 80.99, name: "Civil Hospital" },
    ambulance: { latitude: 26.855, longitude: 80.95, isLive: true },
    route: { coordinates: [[26.855, 80.95], [26.86, 80.94]], distanceKm: 1.4 },
    eta: { minutes: 6, to: "pickup" },
    crew: { vehicleNumber: "UP32 AMB 1", type: "bls", providerName: "Life Line", driverName: "Suresh", driverMobile: "9000000004" },
  },
};

export const earnings = {
  summary: { count: 3, gross: 1200, commission: 120, net: 1080, cashToHandOver: 0 },
  balance: { owed: 1080, paidOut: 500, due: 580 },
  rows: [{ id: "r1", date: iso(-30), label: "Consultation · Asha Verma", detail: "Online", gross: 400, net: 360 }],
};

export const notifications = {
  unreadCount: 1,
  notifications: [{ _id: "n1", title: "Order accepted", body: "Sharma Medicals accepted your order.", link: "/my-orders/o1", createdAt: iso(-1) }],
};

export { iso };
