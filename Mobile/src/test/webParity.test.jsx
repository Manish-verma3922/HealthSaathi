import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";
import { appointment, doctor, medicine, notifications, pharmacy } from "./fixtures";
import { formatTime } from "@/utils/format";

const APP_DIR = "./src/app";

const base = {
  "GET /auth/me": { user: makeUser("patient"), profile: null },
  "GET /notifications": notifications,
  "GET /family": { count: 0, max: 10, members: [] },
  "GET /payments/config": { methods: { cod: true, online: true }, delivery: { fee: 30, freeAbove: 499 } },
};

beforeEach(async () => {
  SecureStore.__store.clear();
  await AsyncStorage.clear();
  SecureStore.__store.set("healthSaathi.token", "test-token");
  SecureStore.__store.set("healthSaathi.user", JSON.stringify(makeUser("patient")));
});

describe("doctor filters (like the website)", () => {
  const cheap = { ...doctor, _id: "d2", name: "Dr. Ravi Sen", consultationFee: 300, experience: 3, isAvailableNow: false, rating: 4.9, reviewCount: 40 };
  const routes = { ...base, "GET /doctors": { doctors: [doctor, cheap] } };

  it("filters by fee and online, and sorts", async () => {
    mockApi(routes);
    await renderRouter(APP_DIR, { initialUrl: "/patient/doctors" });
    expect(await screen.findByText("Dr. Ravi Sen")).toBeTruthy();
    expect(screen.getByText("2 doctors found")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("1 doctors online now"));
    await waitFor(() => expect(screen.queryByText("Dr. Ravi Sen")).toBeNull());
    await fireEvent.press(screen.getByLabelText("Remove filter Online now"));
    expect(await screen.findByText("Dr. Ravi Sen")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Filters"));
    await fireEvent.press(await screen.findByText("Under ₹500"));
    await fireEvent.press(screen.getByLabelText("Show doctors"));
    await waitFor(() => expect(screen.getByText("2 doctors found")).toBeTruthy());

    await fireEvent.press(screen.getByLabelText("Filters, 1 on"));
    // The sheet's chip is the last "Under ₹500" (the first is the active-filter chip).
    await fireEvent.press((await screen.findAllByText("Under ₹500")).at(-1));
    await fireEvent.press(screen.getByText("11 – 15 yrs"));
    await fireEvent.press(screen.getByLabelText("Show doctors"));
    await waitFor(() => expect(screen.queryByText("Dr. Ravi Sen")).toBeNull());
    expect(screen.getByText("1 doctor found")).toBeTruthy();
  });
});

describe("medicine filters and pharmacies (like the website)", () => {
  it("sends the filters to the API and shows one pharmacy's medicines", async () => {
    const calls = mockApi({
      ...base,
      "GET /medicines/categories": { categories: [] },
      "GET /medicines": { available: true, medicines: [medicine] },
      "GET /pharmacies": { pharmacies: [{ ...pharmacy, rating: 4.5 }] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/medicines" });
    expect(await screen.findByText("Paracetamol 650")).toBeTruthy();

    await fireEvent.press(await screen.findByLabelText("Medicines from Sharma Medicals"));
    await waitFor(() => expect(calls.some((call) => call.path.includes("storeId=p1"))).toBe(true));

    await fireEvent.press(screen.getByLabelText("Filters"));
    await fireEvent.press(await screen.findByLabelText("Only medicines in stock"));
    await fireEvent.press(screen.getByText("Under ₹250"));
    await fireEvent.press(screen.getByLabelText("Show medicines"));
    await waitFor(() => expect(calls.some((call) => call.path.includes("inStock=true") && call.path.includes("maxPrice=250"))).toBe(true));
  });
});

describe("appointments", () => {
  it("reschedules to a new free slot", async () => {
    const later = new Date(Date.now() + 3 * 86_400_000);
    later.setUTCHours(6, 30, 0, 0);
    const calls = mockApi({
      ...base,
      "GET /appointments": { appointments: [{ ...appointment, scheduledAt: new Date(Date.now() + 2 * 86_400_000).toISOString() }] },
      "GET /doctors/d1/slots": { hasSchedule: true, slots: [{ startsAt: later.toISOString(), isAvailable: true }] },
      "PATCH /appointments/a1/reschedule": { message: "Appointment moved.", appointment },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/appointments" });
    await fireEvent.press(await screen.findByLabelText("Reschedule"));
    expect(await screen.findByText("Reschedule appointment")).toBeTruthy();
    await fireEvent.press(await screen.findByText(formatTime(later.toISOString())));
    await fireEvent.press(screen.getByLabelText("Move to this time"));
    expect(await screen.findByText("Appointment moved.")).toBeTruthy();
    expect(calls.find((call) => call.method === "PATCH").body.scheduledAt).toBeTruthy();
  });

  it("hides reschedule for instant or soon visits", async () => {
    mockApi({ ...base, "GET /appointments": { appointments: [{ ...appointment, isInstant: true }] } });
    await renderRouter(APP_DIR, { initialUrl: "/patient/appointments" });
    expect(await screen.findByText("Dr. Meera Gupta")).toBeTruthy();
    expect(screen.queryByLabelText("Reschedule")).toBeNull();
  });

  it("orders the doctor's e-prescription from a pharmacy", async () => {
    mockApi({
      ...base,
      "GET /appointments": { appointments: [{ ...appointment, status: "completed", ePrescription: { issuedAt: new Date().toISOString(), file: "rx1" } }] },
      "GET /appointments/a1/prescription/pharmacies": {
        available: true,
        appointment: { doctor, ePrescription: { file: "rx1", items: [{ name: "Paracetamol", dosage: "1 tablet", frequency: "1-0-1", durationDays: 3 }] } },
        pharmacies: [{ pharmacy: { ...pharmacy, distance: 1.2 }, matches: [{ itemIndex: 0, medicine: { ...medicine, prescriptionRequired: true }, exact: true }], missing: [], total: 30 }],
      },
      "GET /prescriptions": { prescriptions: [{ _id: "rx1", fileName: "Dr Meera prescription.pdf", usable: true }] },
      "GET /pharmacies": { pharmacies: [pharmacy] },
      "GET /pilot-stations": { stations: [] },
    });
    const app = await renderRouter(APP_DIR, { initialUrl: "/patient/appointments" });
    await fireEvent.press(await screen.findByText(/^Past/));
    await fireEvent.press(await screen.findByLabelText("Order medicines"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/prescription-order/a1"));
    expect(await screen.findByText("All medicines available")).toBeTruthy();
    expect(screen.getByText(/1 tablet · 1-0-1 · 3 days/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Add to cart & checkout"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/checkout"));
    expect(await screen.findByText("Dr Meera prescription.pdf")).toBeTruthy();
  });
});

describe("edit profile", () => {
  it("loads and saves the patient's details", async () => {
    const calls = mockApi({
      ...base,
      "GET /auth/me": { user: makeUser("patient"), profile: { address: "12 MG Road", city: "Lucknow", state: "UP", pincode: "226001", gender: "female" } },
      "PATCH /auth/me": ({ body }) => ({ user: makeUser("patient", { fullName: body.fullName }), profile: { ...body.profile } }),
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/account" });
    await fireEvent.press(await screen.findByLabelText("Edit profile"));
    const name = await screen.findByDisplayValue("Test patient");
    expect(screen.getByDisplayValue("226001")).toBeTruthy();
    await fireEvent.changeText(name, "Asha Verma");
    await fireEvent.changeText(screen.getByDisplayValue("Lucknow"), "Kanpur");
    await fireEvent.press(screen.getByLabelText("Save profile"));
    expect(await screen.findByText("Profile saved.")).toBeTruthy();
    const saved = calls.find((call) => call.method === "PATCH").body;
    expect(saved).toMatchObject({ fullName: "Asha Verma", profile: { city: "Kanpur", pincode: "226001", gender: "female" } });
  });
});

