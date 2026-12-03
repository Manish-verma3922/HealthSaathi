// @vitest-environment jsdom
// Reminders, vitals, vaccinations, wallet, prescription quotes, home care, cart swaps and clinic tokens.
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppProviders from "../test/AppProviders.jsx";
import Reminders from "./Reminders.jsx";
import Vitals from "./Vitals.jsx";
import Vaccinations from "./Vaccinations.jsx";
import Wallet from "./Wallet.jsx";
import RxRequests from "./RxRequests.jsx";
import HomeCare from "./HomeCare.jsx";
import Cart from "./Cart.jsx";
import { DoctorQueueCard } from "../components/clinic/ClinicQueue.jsx";

const patient = { _id: "p1", role: "patient", fullName: "Asha Verma" };
const json = (status, body) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

// A tiny fake API: "METHOD /path" → body (or a function of the request body).
const mockApi = (routes) => {
  const calls = [];
  vi.stubGlobal("fetch", vi.fn(async (url, options = {}) => {
    const method = (options.method || "GET").toUpperCase();
    const path = String(url).replace(/^https?:\/\/[^/]+\/api/, "");
    const body = options.body ? JSON.parse(options.body) : undefined;
    calls.push({ method, path, body });
    const handler = routes[`${method} ${path}`] ?? routes[`${method} ${path.split("?")[0]}`];
    if (handler === undefined) return json(200, { user: patient, members: [] });
    const result = typeof handler === "function" ? handler(body) : handler;
    return json(result?.status ?? 200, result?.json ?? result);
  }));
  return calls;
};

const renderPage = (element, path = "/") =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={element} />
          <Route path="/checkout" element={<p>Checkout page</p>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );

describe("health tools", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "t", refreshToken: "r", user: patient }));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("adds a medicine reminder and marks today's dose as taken", async () => {
    const reminder = { _id: "r1", medicineName: "Metformin 500", times: ["08:00"], daysOfWeek: [], dose: "1 tablet", instructions: "", isActive: true, pillsLeft: 4, refillAlertAt: 5, personName: "" };
    let saved = false;
    const calls = mockApi({
      "GET /medicine-reminders": () => (saved
        ? { reminders: [reminder], today: [{ reminderId: "r1", time: "08:00", status: "due", medicineName: "Metformin 500", dose: "1 tablet" }] }
        : { reminders: [], today: [] }),
      "POST /medicine-reminders": () => {
        saved = true;
        return { status: 201, json: { message: "Reminder saved. We will notify you at each time." } };
      },
      "POST /medicine-reminders/r1/log": { message: "Marked as taken. 👍" },
    });
    renderPage(<Reminders />);
    fireEvent.click(await screen.findByRole("button", { name: /Add reminder/ }));
    fireEvent.change(screen.getByLabelText("Medicine name"), { target: { value: "Metformin 500" } });
    fireEvent.click(screen.getByRole("button", { name: /Night/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save reminder" }));
    expect(await screen.findByText(/Reminder saved/)).toBeInTheDocument();
    const create = calls.find((call) => call.method === "POST" && call.path === "/medicine-reminders");
    expect(create.body.medicineName).toBe("Metformin 500");
    expect(create.body.times).toEqual(["08:00", "21:00"]);

    expect(await screen.findByText(/running low/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark Metformin 500 at 08:00 as taken" }));
    await waitFor(() => expect(calls.some((call) => call.path === "/medicine-reminders/r1/log")).toBe(true));
    expect(calls.find((call) => call.path === "/medicine-reminders/r1/log").body).toEqual({ time: "08:00", status: "taken" });
  });

  it("saves a blood pressure reading and shows it as high", async () => {
    let readings = [];
    const calls = mockApi({
      "GET /vitals": () => ({ readings, latest: readings[0] ? { bp: readings[0] } : {} }),
      "POST /vitals": (body) => {
        readings = [{ _id: "v1", type: "bp", systolic: body.systolic, diastolic: body.diastolic, takenAt: new Date().toISOString(), flag: "high" }];
        return { status: 201, json: { message: "Saved. This reading is outside the usual range; keep an eye on it and talk to your doctor.", reading: readings[0] } };
      },
    });
    renderPage(<Vitals />);
    fireEvent.change(await screen.findByLabelText("Upper (systolic)"), { target: { value: "150" } });
    fireEvent.change(screen.getByLabelText("Lower (diastolic)"), { target: { value: "95" } });
    fireEvent.click(screen.getByRole("button", { name: "Save reading" }));
    expect(await screen.findByText(/outside the usual range/)).toBeInTheDocument();
    expect(calls.find((call) => call.method === "POST").body).toMatchObject({ type: "bp", systolic: 150, diastolic: 95 });
    expect(await screen.findByText("Blood pressure: 150/95 mmHg")).toBeInTheDocument();
  });

  it("shows a child's vaccine schedule and marks a dose as given", async () => {
    const member = { _id: "m1", fullName: "Baby Aarav", relation: "son", dateOfBirth: "2026-10-01" };
    const calls = mockApi({
      "GET /family": { members: [member], count: 1, max: 10 },
      "GET /vaccinations": {
        name: "Baby Aarav", isChild: true, summary: { overdue: 1, upcoming: 1 }, source: "IAP schedule",
        schedule: [
          { key: "bcg", name: "BCG", age: "At birth", dueDate: "2026-10-01", status: "overdue", protectsAgainst: "Tuberculosis" },
          { key: "mmr-1", name: "MMR – 1", age: "9 months", dueDate: "2027-07-01", status: "upcoming", protectsAgainst: "Measles" },
        ],
      },
      "PUT /vaccinations/bcg": { message: "Marked as given." },
    });
    renderPage(<Vaccinations />);
    expect(await screen.findByText("BCG")).toBeInTheDocument();
    await waitFor(() => expect(calls.some((call) => call.path === "/vaccinations?member=m1")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Mark BCG as given" }));
    await waitFor(() => expect(calls.some((call) => call.method === "PUT")).toBe(true));
    expect(calls.find((call) => call.method === "PUT").body).toEqual({ memberId: "m1", givenOn: "2026-10-01" });
  });

  it("shows the wallet balance and the referral code", async () => {
    mockApi({
      "GET /wallet": {
        balance: 100,
        transactions: [{ _id: "w1", amount: 50, type: "referral_reward", note: "Ravi placed their first order", createdAt: new Date().toISOString() }],
        referral: { code: "ASHA4821", friendsJoined: 1, earned: 50, rewards: { referrer: 50, friend: 50 } },
      },
    });
    renderPage(<Wallet />);
    expect(await screen.findByText("₹100")).toBeInTheDocument();
    expect(screen.getByText("ASHA4821")).toBeInTheDocument();
    expect(screen.getByText("Referral reward")).toBeInTheDocument();
  });

  it("accepting a pharmacy's price list fills the cart and opens checkout", async () => {
    const quoted = {
      _id: "q1", status: "quoted", createdAt: new Date().toISOString(), pharmacy: { _id: "ph1", name: "Saathi Pharmacy" },
      items: [{ medicine: "m1", name: "Amoxicillin 500", quantity: 2, unitPrice: 90 }], total: 180, storeNote: "Take after food",
    };
    mockApi({
      "GET /rx-requests": { requests: [quoted] },
      "POST /rx-requests/q1/accept": {
        cart: [{ _id: "m1", name: "Amoxicillin 500", price: 90, stockQuantity: 10, quantity: 2, pharmacy: { _id: "ph1", name: "Saathi Pharmacy" } }],
        prescriptionId: "rx1",
      },
    });
    renderPage(<RxRequests />);
    expect(await screen.findByText("Pharmacist: Take after food")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Accept & checkout/ }));
    expect(await screen.findByText("Checkout page")).toBeInTheDocument();
    const cart = JSON.parse(localStorage.getItem("healthSaathiCart"));
    expect(cart[0]).toMatchObject({ id: "m1", quantity: 2, storeId: "ph1" });
  });

  it("books a physiotherapy visit at home", async () => {
    localStorage.setItem("userLocation", JSON.stringify({ latitude: 26.77, longitude: 83.38, address: "12 Test Street, Gorakhpur" }));
    const calls = mockApi({
      "GET /home-care/services": { services: [{ _id: "s1", name: "Physiotherapy session", category: "physiotherapy", price: 599, description: "Home session" }] },
      "GET /home-care/bookings": { bookings: [] },
      "POST /home-care/bookings": { status: 201, json: { message: "Request sent. Our care team will call you to confirm.", booking: {} } },
    });
    renderPage(<HomeCare />);
    fireEvent.click(await screen.findByRole("button", { name: "Book" }));
    fireEvent.change(screen.getByLabelText("Number of visits"), { target: { value: "5" } });
    expect(screen.getByText("₹2995")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Request booking" }));
    expect(await screen.findByText(/Our care team will call you/)).toBeInTheDocument();
    expect(calls.find((call) => call.method === "POST").body).toMatchObject({ serviceId: "s1", sessions: 5, address: "12 Test Street, Gorakhpur", latitude: 26.77 });
  });

  it("offers a cheaper medicine with the same salt in the cart", async () => {
    localStorage.setItem("healthSaathiCart", JSON.stringify([{ id: "64b000000000000000000001", name: "Dolo 650", price: 32, quantity: 2, storeId: "ph1", storeName: "Saathi Pharmacy", inStock: true }]));
    mockApi({
      "POST /medicines/alternatives": { swaps: { "64b000000000000000000001": { _id: "64b000000000000000000002", name: "Paracetamol 650", price: 12, saving: 20, stockQuantity: 9, pharmacy: "ph1" } } },
      "GET /payments/config": { methods: { cod: true }, delivery: { fee: 30, freeAbove: 0 } },
    });
    renderPage(<Cart />);
    expect(await screen.findByText(/save ₹40/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Switch & save" }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem("healthSaathiCart"))[0]).toMatchObject({ id: "64b000000000000000000002", quantity: 2, price: 12 }));
  });

  it("the doctor calls the next clinic token", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "d", user: { _id: "d1", role: "doctor", fullName: "Dr. Queue" } }));
    let current = 0;
    const tokens = [
      { token: 1, appointmentId: "a1", patientName: "Asha Verma", scheduledAt: new Date().toISOString(), status: "confirmed" },
      { token: 2, appointmentId: "a2", patientName: "Ravi Kumar", scheduledAt: new Date().toISOString(), status: "confirmed" },
    ];
    mockApi({
      "GET /doctor/queue": () => ({ date: "2026-12-03", current, tokens }),
      "PATCH /doctor/queue": () => {
        current += 1;
        return { current, tokens };
      },
    });
    renderPage(<DoctorQueueCard token="d" />);
    fireEvent.click(await screen.findByRole("button", { name: /Call next/ }));
    await waitFor(() => expect(screen.getByText("Asha Verma")).toBeInTheDocument());
  });
});
