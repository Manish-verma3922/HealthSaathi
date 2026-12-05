// Home care partners, health records & ABHA, blood donors, care plans, Ayushman hospitals,
// monthly refills, reviews and receipts: the website features brought to the app.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";
import { appointment, labBooking, medicine, notifications, order } from "./fixtures";
import { linkToRoute } from "@/navigation/links";
import { appointmentHasReceipt, homeCareHasReceipt, labHasReceipt } from "@/utils/receipts";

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
const posted = (calls, method, path) => calls.find((call) => call.method === method && call.path === path);
const find = (text) => screen.findByText(text, {}, { timeout: 8000 });

beforeEach(async () => {
  SecureStore.__store.clear();
  await AsyncStorage.clear();
});

describe("home care partners", () => {
  const visit = { _id: "hv000001", serviceName: "Nursing visit", sessions: 2, total: 1200, patientName: "Kamla Devi", patientMobile: "9876500001", address: "12 Test Street", scheduledAt: new Date().toISOString(), status: "assigned" };

  it("see their visits and can pause new visits", async () => {
    signInAs("home_care_provider");
    const calls = mockApi({
      ...common("home_care_provider"),
      "GET /home-care/partner/me": { profile: { providerName: "Sunita Care", isApproved: true, isAvailable: true }, counts: { upcoming: 1, completed: 4 } },
      "GET /home-care/partner/bookings": { bookings: [visit] },
      "PATCH /home-care/partner/availability": { message: "You will not get new visits for now." },
    });
    await renderRouter(APP_DIR, { initialUrl: "/homecare" });
    expect(await find("Nursing visit × 2")).toBeTruthy();
    expect(screen.getByLabelText("Mark visit done")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Pause new visits"));
    expect(await find("You will not get new visits for now.")).toBeTruthy();
    expect(posted(calls, "PATCH", "/home-care/partner/availability").body).toEqual({ isAvailable: false });
  });

  it("are told when their account is still being verified", async () => {
    signInAs("home_care_provider");
    mockApi({
      ...common("home_care_provider"),
      "GET /home-care/partner/me": { profile: { providerName: "Sunita Care", isApproved: false, isAvailable: true }, counts: { upcoming: 0, completed: 0 } },
      "GET /home-care/partner/bookings": { bookings: [] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/homecare" });
    expect(await find("Your account is waiting for verification")).toBeTruthy();
  });

  it("can sign up from the app", async () => {
    mockApi({ "GET /auth/otp/config": { emailRequired: false } });
    await renderRouter(APP_DIR, { initialUrl: "/register" });
    expect(await find("Home Care Partner")).toBeTruthy();
  });

  it("are approved by an admin in the app", async () => {
    signInAs("admin");
    const calls = mockApi({
      ...common("admin"),
      "GET /admin/doctors": { doctors: [] },
      "GET /admin/home-care/providers": { providers: [{ _id: "hp1", providerName: "Sunita Care", qualification: "GNM", experience: 6, categories: ["nursing"], city: "Gorakhpur", isApproved: false, license: { fileName: "gnm.pdf" }, user: { _id: "u9", email: "sunita@example.com" } }] },
      "PATCH /admin/home-care/providers/hp1/approval": { message: "Home care partner approved." },
    });
    await renderRouter(APP_DIR, { initialUrl: "/admin/approvals" });
    await fireEvent.press(await screen.findByText("Home care", {}, { timeout: 8000 }));
    expect(await find("Sunita Care")).toBeTruthy();
    await fireEvent.press(screen.getByText("Approve"));
    expect(await find("Home care partner approved.")).toBeTruthy();
    expect(posted(calls, "PATCH", "/admin/home-care/providers/hp1/approval").body).toEqual({ isApproved: true });
  });
});

describe("patient features", () => {
  beforeEach(() => signInAs("patient"));

  it("health records: shows the profile and saves the ABHA number", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /abha": { abhaNumber: "", abhaAddress: "" },
      "PUT /abha": { message: "ABHA saved.", abhaNumber: "91-1234-5678-9012", abhaAddress: "" },
      "GET /health-records": {
        person: { fullName: "Test patient", relation: "self", age: 40, gender: "male", bloodGroup: "B+", allergies: ["Penicillin"], chronicConditions: [], currentMedications: [] },
        records: [{ _id: "r1", title: "Blood test March", category: "lab_report", createdAt: new Date().toISOString() }],
        uploadedPrescriptions: [],
        consultations: [],
      },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/health-records" });
    expect(await find("Penicillin")).toBeTruthy();
    expect(screen.getByText("Blood test March")).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText("91-1234-5678-9012"), "91123456789012");
    await fireEvent.press(screen.getByLabelText("Save ABHA"));
    expect(await find("ABHA linked")).toBeTruthy();
    expect(posted(calls, "PUT", "/abha").body).toMatchObject({ abhaNumber: "91123456789012" });
  });

  it("blood donors: a donor answers a nearby request and gets the family's phone", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /blood/donor": { donor: { bloodGroup: "O+", city: "Gorakhpur", donations: 1, isAvailable: true, canDonateNow: true, latitude: 26.7, longitude: 83.3 } },
      "GET /blood/requests/mine": { requests: [] },
      "GET /blood/requests/nearby": { requests: [{ _id: "br1", bloodGroup: "O+", units: 2, patientName: "Sita", hospital: "BRD Medical College", city: "Gorakhpur", distance: 3, neededBy: new Date().toISOString(), answered: false }] },
      "POST /blood/requests/br1/respond": { message: "Thank you! The family has your number.", contactPhone: "9876500011" },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/blood" });
    expect(await find("You are a blood donor")).toBeTruthy();
    await fireEvent.press(await screen.findByLabelText("I can donate"));
    expect(await find("Thank you! The family has your number. Phone: 9876500011")).toBeTruthy();
    expect(posted(calls, "POST", "/blood/requests/br1/respond")).toBeTruthy();
  });

  it("care plans: sends a request to join a plan", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /care-plans": { plans: [{ _id: "p1", name: "Diabetes Care", condition: "diabetes", description: "Sugar under control", benefits: ["Monthly doctor call"], monthlyPrice: 499 }], months: [1, 3, 6, 12] },
      "GET /care-plans/mine": { enrollments: [] },
      "POST /care-plans/enroll": { message: "Request sent. Our care team will call you." },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/care-plans" });
    await fireEvent.press(await screen.findByLabelText("Join Diabetes Care", {}, { timeout: 8000 }));
    await fireEvent.press(await screen.findByLabelText("Send request"));
    expect(await find("Request sent. Our care team will call you.")).toBeTruthy();
    expect(posted(calls, "POST", "/care-plans/enroll").body).toMatchObject({ planId: "p1", months: 3 });
  });

  it("Ayushman hospitals: lists hospitals that take the card", async () => {
    mockApi({
      ...common("patient"),
      "GET /hospitals": { hospitals: [{ _id: "h1", name: "District Hospital", type: "government", address: "Civil Lines", city: "Gorakhpur", acceptsAyushman: true, emergency24x7: true, specialties: ["Cardiology"], phone: "0551222333", distance: null }] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/ayushman-hospitals" });
    expect(await find("District Hospital")).toBeTruthy();
    expect(screen.getByText("Ayushman card accepted")).toBeTruthy();
  });

  it("monthly refills: reorder fills the cart", async () => {
    const calls = mockApi({
      ...common("patient"),
      "GET /orders": { orders: [order] },
      "GET /repeat-orders": { plans: [{ _id: "rp1", items: [{ name: "Paracetamol 650", quantity: 2 }], everyDays: 30, pharmacyName: "Sharma Medicals", nextDueOn: "2026-12-20", isActive: true }] },
      "POST /repeat-orders/rp1/reorder": { plan: {}, available: [{ medicine, quantity: 2 }], missing: [] },
    });
    const app = await renderRouter(APP_DIR, { initialUrl: "/patient/orders" });
    expect(await find("Monthly refills")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Reorder now"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/cart"));
    expect(posted(calls, "POST", "/repeat-orders/rp1/reorder")).toBeTruthy();
    expect(await find("Paracetamol 650")).toBeTruthy();
  });

  it("past visits offer a receipt and a review", async () => {
    mockApi({
      ...common("patient"),
      "GET /appointments": { appointments: [{ ...appointment, status: "completed", paymentMethod: "online", paymentStatus: "paid", scheduledAt: new Date(Date.now() - 86_400_000).toISOString() }] },
      "GET /reviews/mine": { review: null, canReview: true },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/appointments" });
    await fireEvent.press(await screen.findByText(/^Past/, {}, { timeout: 8000 }));
    expect(await find("Receipt")).toBeTruthy();
    expect(await find(/How was your consultation with/)).toBeTruthy();
  });

  it("lab bookings offer a receipt once paid", async () => {
    mockApi({
      ...common("patient"),
      "GET /lab-bookings": { bookings: [{ ...labBooking, status: "report_ready", paymentMethod: "cod", hasReport: true }] },
      "GET /reviews/mine": { review: null, canReview: false },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/lab-bookings" });
    expect(await find("Receipt")).toBeTruthy();
  });
});

describe("ratings and reviews", () => {
  beforeEach(() => signInAs("patient"));

  it("doctor profile lists what other patients wrote", async () => {
    mockApi({
      ...common("patient"),
      "GET /doctors/d1": { doctor: { ...appointment.doctor, _id: "d1", name: "Dr. Meera Gupta", specialization: "General Physician", qualification: "MBBS", experience: 8, consultationFee: 400, rating: 4.5, reviewCount: 2 } },
      "GET /doctors/d1/slots": { hasSchedule: true, slots: [] },
      "GET /reviews": { summary: { average: 4.5, count: 2, breakdown: {} }, hasMore: false, reviews: [{ _id: "rv1", rating: 5, comment: "Listened patiently.", author: "Ravi K.", createdAt: new Date().toISOString() }] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/doctor/d1" });
    expect(await find("Listened patiently.")).toBeTruthy();
    expect(screen.getByText("4.5 out of 5 · 2 reviews")).toBeTruthy();
    expect(screen.getByLabelText("Share this doctor")).toBeTruthy();
  });

  it("home care services show their rating", async () => {
    mockApi({
      ...common("patient"),
      "GET /home-care/services": { services: [{ _id: "s1", name: "Nursing visit", category: "nursing", price: 600, description: "", rating: 4.2, reviews: 5 }] },
      "GET /home-care/bookings": { bookings: [] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/home-care" });
    expect(await find("4.2 ★ (5)")).toBeTruthy();
  });
});

describe("receipt rules and notification links", () => {
  it("offer receipts only once a booking is paid", () => {
    expect(labHasReceipt({ paymentMethod: "cod", status: "confirmed" })).toBe(false);
    expect(labHasReceipt({ paymentMethod: "cod", status: "sample_collected" })).toBe(true);
    expect(appointmentHasReceipt({ paymentMethod: "direct", status: "completed" })).toBe(true);
    expect(appointmentHasReceipt({ paymentMethod: "online", paymentStatus: "unpaid", status: "payment_pending" })).toBe(false);
    expect(homeCareHasReceipt({ status: "completed" })).toBe(true);
  });

  it("open the right app screen from a notification", () => {
    expect(linkToRoute("/my-orders?refill=rp1", "patient")).toBe("/patient/orders?refill=rp1");
    expect(linkToRoute("/blood?request=br1", "patient")).toBe("/patient/blood?request=br1");
    expect(linkToRoute("/care-plans", "patient")).toBe("/patient/care-plans");
    expect(linkToRoute("/home-care/partner", "home_care_provider")).toBe("/homecare");
    expect(linkToRoute("/earnings", "home_care_provider")).toBe("/homecare/earnings");
    // A doctor who is also a blood donor opens the website's blood page inside the app.
    expect(linkToRoute("/blood?request=br1", "doctor")).toBe(`/doctor/web?path=${encodeURIComponent("/blood?request=br1")}&title=Blood%20donors`);
  });
});
