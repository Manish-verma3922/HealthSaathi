import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";
import {
  ambulanceBooking, appointment, doctor, earnings, labBooking, labOption, labTest, medicine, notifications, order, tracking,
} from "./fixtures";

const APP_DIR = "./src/app";

const signInAs = (role) => {
  SecureStore.__store.set("healthSaathi.token", "test-token");
  SecureStore.__store.set("healthSaathi.user", JSON.stringify(makeUser(role)));
};

const common = (role) => ({
  "GET /auth/me": { user: makeUser(role) },
  "GET /notifications": notifications,
  "GET /payments/config": { methods: { cod: true, online: true }, delivery: { fee: 30, freeAbove: 499 } },
  "GET /family": { count: 0, max: 10, members: [] },
});

beforeEach(async () => {
  SecureStore.__store.clear();
  await AsyncStorage.clear();
});

describe("patient screens", () => {
  beforeEach(() => signInAs("patient"));

  it.each([
    ["/patient/medicines", { "GET /medicines/categories": { categories: ["Pain Relief"] }, "GET /medicines": { available: true, medicines: [medicine] } }, "Paracetamol 650"],
    ["/patient/medicine/m1", { "GET /medicines/m1": { medicine } }, "For fever and pain."],
    ["/patient/cart", {}, "Your cart is empty"],
    ["/patient/orders", { "GET /orders": { orders: [order] } }, "Sharma Medicals"],
    ["/patient/orders/o1", { "GET /orders/o1/tracking": { order, tracking } }, "4821"],
    ["/patient/doctors", { "GET /doctors": { doctors: [doctor] } }, "Dr. Meera Gupta"],
    ["/patient/doctor/d1", { "GET /doctors/d1": { doctor }, "GET /doctors/d1/slots": { hasSchedule: true, slots: [{ startsAt: new Date(Date.now() + 86400000).toISOString(), isAvailable: true }] } }, "Consult now"],
    ["/patient/appointments", { "GET /appointments": { appointments: [appointment] } }, "Open chat"],
    ["/patient/consultation/a1", { "GET /consultations/a1": { consultation: { status: "confirmed", canChat: true, canCall: false, other: { name: "Dr. Meera Gupta", subtitle: "General Physician" }, patientNote: "Fever since 2 days" } }, "GET /consultations/a1/messages": { messages: [{ _id: "x1", sender: "user-doctor", kind: "text", text: "Hello, how are you feeling?", createdAt: new Date().toISOString() }] } }, "Hello, how are you feeling?"],
    ["/patient/lab-tests", { "GET /lab-tests/categories": { categories: [{ id: "blood", count: 3 }] }, "GET /lab-tests": { available: true, tests: [labTest] } }, "Complete Blood Count"],
    ["/patient/lab-test/t1", { "GET /lab-tests/t1": { test: labTest, available: true, labs: [labOption] } }, "City Diagnostics"],
    ["/patient/lab-book?testId=t1&labId=lab1", { "GET /lab-tests/t1": { test: labTest, available: true, labs: [labOption] }, "GET /lab-bookings/labs/lab1/slots": { slots: [], homeCollection: { isAvailable: true, baseCharge: 50 } } }, "Sample collection"],
    ["/patient/lab-bookings", { "GET /lab-bookings": { bookings: [labBooking] } }, "Complete Blood Count"],
    ["/patient/ambulance", { "GET /ambulance/bookings": { bookings: [] } }, "SOS"],
    ["/patient/ambulance/b1", { "GET /ambulance/bookings/b1": { booking: ambulanceBooking } }, "7731"],
    ["/patient/ambulance/history", { "GET /ambulance/bookings": { bookings: [ambulanceBooking] } }, "Emergency SOS"],
    ["/patient/ai-assistant", { "GET /ai-assistant/sessions": { sessions: [] } }, "Aaj aapko kya takleef hai?"],
    ["/patient/family", {}, "No family members yet"],
    ["/patient/notifications", {}, "Order accepted"],
    ["/patient/account", {}, "My orders"],
  ])("renders %s", async (url, routes, text) => {
    mockApi({ ...common("patient"), ...routes });
    await renderRouter(APP_DIR, { initialUrl: url });
    expect(await screen.findByText(text, {}, { timeout: 8000 })).toBeTruthy();
  });

  it("adds a medicine to the cart and opens checkout", async () => {
    mockApi({ ...common("patient"), "GET /medicines/categories": { categories: [] }, "GET /medicines": { available: true, medicines: [medicine] } });
    const app = await renderRouter(APP_DIR, { initialUrl: "/patient/medicines" });
    await fireEvent.press(await screen.findByLabelText("Add Paracetamol 650 to cart"));
    await fireEvent.press(await screen.findByLabelText("View cart, 1 items"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/cart"));
    await fireEvent.press(await screen.findByLabelText("Proceed to checkout"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/checkout"));
    expect(await screen.findByText("Cash on delivery")).toBeTruthy();
  });

  it("offers railway station handover when the pharmacy serves a station", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /medicines/categories": { categories: [] },
      "GET /medicines": { available: true, medicines: [medicine] },
      "GET /pharmacies": { pharmacies: [{ ...medicine.pharmacy, stationId: "GKP", stationDistance: 2 }] },
      "GET /pilot-stations": { stations: [{ stationId: "GKP", name: "Gorakhpur Junction", latitude: 26.76, longitude: 83.38 }] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/medicines" });
    await fireEvent.press(await screen.findByLabelText("Add Paracetamol 650 to cart"));
    await fireEvent.press(await screen.findByLabelText("View cart, 1 items"));
    await fireEvent.press(await screen.findByLabelText("Proceed to checkout"));
    await fireEvent.press(await screen.findByText("At Gorakhpur Junction"));
    await fireEvent.changeText(await screen.findByPlaceholderText("e.g. 15017"), "15017");
    await fireEvent.changeText(screen.getByPlaceholderText("e.g. S1"), "S1");
    await fireEvent.press(screen.getByText(/^Place order/));
    expect(await screen.findByText("Choose when your train reaches the station.")).toBeTruthy();
    expect(calls.some((call) => call.method === "POST" && call.path === "/orders")).toBe(false);
  });
});

describe.each([
  ["doctor", "/doctor", { "GET /doctor/appointments": { appointments: [{ ...appointment, status: "requested" }] }, "GET /doctor/availability": { isListed: true, instantAvailable: false } }, "Accept"],
  ["doctor", "/doctor/earnings", { "GET /earnings/me": earnings }, "You earned"],
  ["delivery_boy", "/delivery/earnings", { "GET /earnings/me": { ...earnings, cash: { collected: 5200, deposited: 0, inHand: 5200, limit: 5000, overLimit: true }, deposits: [] } }, "Cash with you"],
  ["medical_store", "/store", { "GET /store/orders": { orders: [{ ...order, status: "requested", deliveryPartner: null }] } }, "Reject"],
  ["medical_store", "/store/inventory", { "GET /store/medicines": { count: 1, medicines: [{ ...medicine, isActive: true }] } }, "Paracetamol 650"],
  ["delivery_boy", "/delivery", { "GET /delivery/status": { profile: { isOnline: true, isApproved: true } }, "GET /delivery/orders/available": { orders: [] }, "GET /delivery/orders/mine": { orders: [order] } }, "Current delivery"],
  ["lab_partner", "/lab", { "GET /lab-partner/bookings": { bookings: [{ ...labBooking, status: "pending" }] }, "GET /lab-partner/status": { lab: { labName: "City Diagnostics", isListed: true }, offerings: [{}] } }, "Confirm"],
  ["ambulance_provider", "/ambulance", { "GET /ambulance-partner/status": { profile: { isApproved: true, providerName: "Life Line" }, vehicles: [{ _id: "v1", vehicleNumber: "UP32 AMB 1", type: "bls", status: "approved", isOnline: false, missingDocuments: [] }], offers: [], activeTrips: [], recentTrips: [] } }, "UP32 AMB 1"],
  ["admin", "/admin", { "GET /admin/overview": { users: { patient: 10 }, orders: { delivered: 4 }, ordersToday: 2, pending: { doctors: 1 }, ambulance: { activeTrips: 0, openSafetyAlerts: 0 }, activeServiceAreas: 1 } }, "Waiting for approval"],
  ["admin", "/admin/approvals", { "GET /admin/doctors": { doctors: [{ _id: "dp1", name: "Dr. New", specialization: "ENT", isListed: false, user: { email: "new@example.com" } }] } }, "Dr. New"],
])("%s screen %s", (role, url, routes, text) => {
  it("renders", async () => {
    signInAs(role);
    mockApi({ ...common(role), ...routes });
    await renderRouter(APP_DIR, { initialUrl: url });
    expect(await screen.findByText(text, {}, { timeout: 8000 })).toBeTruthy();
  });
});
