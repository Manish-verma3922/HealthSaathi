// Reminders, vitals, vaccinations, wallet, prescription quotes, home care, cheaper medicines,
// coupons and clinic tokens in the app.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";
import { medicine } from "./fixtures";

const APP_DIR = "./src/app";
const notifications = { notifications: [], unreadCount: 0 };

const signInAs = (role) => {
  SecureStore.__store.set("healthSaathi.token", "test-token");
  SecureStore.__store.set("healthSaathi.user", JSON.stringify(makeUser(role)));
};
const common = (role) => ({
  "GET /auth/me": { user: makeUser(role) },
  "GET /notifications": notifications,
  "GET /family": { count: 0, max: 10, members: [] },
});

beforeEach(async () => {
  SecureStore.__store.clear();
  await AsyncStorage.clear();
});

describe("patient health tools", () => {
  beforeEach(() => signInAs("patient"));

  it("marks today's medicine dose as taken", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /medicine-reminders": {
        reminders: [{ _id: "r1", medicineName: "Metformin 500", times: ["08:00"], daysOfWeek: [], pillsLeft: 3, refillAlertAt: 5 }],
        today: [{ reminderId: "r1", time: "08:00", status: "due", medicineName: "Metformin 500", dose: "1 tablet" }],
      },
      "POST /medicine-reminders/r1/log": { message: "Marked as taken.", refillAlert: false },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/reminders" });
    expect(await screen.findByText(/running low, tap to reorder/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Mark Metformin 500 at 08:00 as taken"));
    await waitFor(() => expect(calls.some((call) => call.path === "/medicine-reminders/r1/log")).toBe(true));
    expect(calls.find((call) => call.path === "/medicine-reminders/r1/log").body).toEqual({ time: "08:00", status: "taken" });
  });

  it("saves a blood pressure reading", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /vitals": { readings: [], latest: {} },
      "POST /vitals": { message: "Saved.", reading: { flag: "normal" } },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/vitals" });
    await fireEvent.changeText(await screen.findByLabelText("Upper"), "118");
    await fireEvent.changeText(screen.getByLabelText("Lower"), "76");
    await fireEvent.press(screen.getByLabelText("Save reading"));
    await waitFor(() => expect(calls.some((call) => call.method === "POST" && call.path === "/vitals")).toBe(true));
    expect(calls.find((call) => call.method === "POST").body).toEqual({ type: "bp", systolic: 118, diastolic: 76 });
    expect(await screen.findByText("Saved.")).toBeTruthy();
  });

  it("shows the vaccine schedule and marks a dose as given", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /vaccinations": {
        name: "Baby", isChild: true, summary: {}, source: "IAP schedule",
        schedule: [{ key: "bcg", name: "BCG", age: "At birth", dueDate: "2026-10-01", status: "overdue", protectsAgainst: "Tuberculosis" }],
      },
      "PUT /vaccinations/bcg": { message: "Marked as given." },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/vaccinations" });
    await fireEvent.press(await screen.findByLabelText("Mark BCG as given"));
    await waitFor(() => expect(calls.some((call) => call.method === "PUT")).toBe(true));
    expect(calls.find((call) => call.method === "PUT").body).toEqual({ givenOn: "2026-10-01" });
  });

  it("shows the wallet and referral code", async () => {
    mockApi({
      ...common("patient"),
      "GET /wallet": { balance: 150, transactions: [], referral: { code: "ASHA4821", friendsJoined: 2, earned: 100, rewards: { referrer: 50, friend: 50 } } },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/wallet" });
    expect(await screen.findByLabelText("Your referral code")).toBeTruthy();
    expect(screen.getByText("ASHA4821")).toBeTruthy();
    expect(screen.getByText(/2 friends joined/)).toBeTruthy();
  });

  it("books home physiotherapy", async () => {
    await AsyncStorage.setItem("healthSaathi.location", JSON.stringify({ latitude: 26.77, longitude: 83.38, label: "12 Test Street, Gorakhpur" }));
    const calls = mockApi({
      ...common("patient"),
      "GET /home-care/services": { services: [{ _id: "s1", name: "Physiotherapy session", category: "physiotherapy", price: 599, description: "Home session" }] },
      "GET /home-care/bookings": { bookings: [] },
      "POST /home-care/bookings": { message: "Request sent. Our care team will call you to confirm.", booking: {} },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/home-care" });
    await fireEvent.press(await screen.findByLabelText("Book Physiotherapy session"));
    await fireEvent.press(await screen.findByLabelText("Request booking", {}, { timeout: 8000 }));
    await waitFor(() => expect(calls.some((call) => call.method === "POST" && call.path === "/home-care/bookings")).toBe(true));
    expect(calls.find((call) => call.method === "POST" && call.path === "/home-care/bookings").body).toMatchObject({ serviceId: "s1", sessions: 1, latitude: 26.77, address: "12 Test Street, Gorakhpur" });
  });

  it("offers a cheaper medicine with the same salt on the medicine page", async () => {
    mockApi({
      ...common("patient"),
      "GET /medicines/m1": { medicine },
      "GET /medicines/m1/alternatives": { composition: "Paracetamol (650mg)", alternatives: [{ _id: "m2", name: "Paracetamol 650 generic", price: 12, saving: 18, pharmacy: { name: "Sharma Medicals" } }], marketBrands: [] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/medicine/m1" });
    expect(await screen.findByText("Same medicine, lower price", {}, { timeout: 8000 })).toBeTruthy();
    expect(screen.getByText("Paracetamol 650 generic")).toBeTruthy();
  });

  it("applies a coupon at checkout", async () => {
    await AsyncStorage.setItem("healthSaathi.cart", JSON.stringify([{ id: "m1", name: "Paracetamol 650", price: 200, quantity: 1, storeId: "s1", storeName: "Sharma Medicals", inStock: true, stockQuantity: 10 }]));
    const calls = mockApi({
      ...common("patient"),
      "GET /payments/config": { methods: { cod: true, online: false }, delivery: { fee: 30, freeAbove: 499 } },
      "GET /coupons": { coupons: [{ code: "PEHLA50", description: "₹50 off" }] },
      "GET /wallet": { balance: 0 },
      "POST /coupons/check": { message: "Coupon applied", coupon: { code: "PEHLA50" }, discount: 50 },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/checkout" });
    await fireEvent.press(await screen.findByLabelText("Use PEHLA50", {}, { timeout: 8000 }));
    expect(await screen.findByText("PEHLA50: −₹50", {}, { timeout: 8000 })).toBeTruthy();
    expect(calls.find((call) => call.path === "/coupons/check").body).toEqual({ code: "PEHLA50", subtotal: 200 });
  });
});

describe("doctor clinic tokens", () => {
  beforeEach(() => signInAs("doctor"));

  it("calls the next token", async () => {
    let current = 0;
    const tokens = [{ token: 1, appointmentId: "a1", patientName: "Asha Verma", scheduledAt: new Date().toISOString(), status: "confirmed" }];
    const calls = mockApi({
      ...common("doctor"),
      "GET /doctor/appointments": { appointments: [] },
      "GET /doctor/availability": { isListed: true, availability: { weekly: [] } },
      "GET /doctor/queue": () => ({ date: "2026-12-03", current, tokens }),
      "PATCH /doctor/queue": () => {
        current = 1;
        return { current, tokens };
      },
    });
    await renderRouter(APP_DIR, { initialUrl: "/doctor" });
    await fireEvent.press(await screen.findByLabelText("Call next", {}, { timeout: 8000 }));
    await waitFor(() => expect(calls.some((call) => call.method === "PATCH" && call.path === "/doctor/queue")).toBe(true));
    expect(await screen.findByText("Asha Verma", {}, { timeout: 8000 })).toBeTruthy();
  });
});

// Last: it navigates into the checkout, which stays mounted for the rest of the file.
describe("prescription quotes", () => {
  beforeEach(() => signInAs("patient"));

  it("accepts a pharmacy's price list and goes to checkout", async () => {
    mockApi({
      ...common("patient"),
      "GET /rx-requests": { requests: [{ _id: "q1", status: "quoted", createdAt: new Date().toISOString(), pharmacy: { name: "Saathi Pharmacy" }, items: [{ medicine: "m1", name: "Amoxicillin 500", quantity: 2, unitPrice: 90 }], total: 180 }] },
      "POST /rx-requests/q1/accept": { cart: [{ ...medicine, quantity: 2 }], prescriptionId: "rx1" },
      "GET /payments/config": { methods: { cod: true, online: false }, delivery: { fee: 30, freeAbove: 499 } },
    });
    const app = await renderRouter(APP_DIR, { initialUrl: "/patient/rx-requests" });
    await fireEvent.press(await screen.findByLabelText("Accept & checkout"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/checkout"));
    await waitFor(async () => expect(JSON.parse(await AsyncStorage.getItem("healthSaathi.cart"))[0].quantity).toBe(2));
  });
});
