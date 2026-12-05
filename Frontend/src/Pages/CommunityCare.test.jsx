// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Blood from "./Blood.jsx";
import CarePlans from "./CarePlans.jsx";
import AyushmanHospitals from "./AyushmanHospitals.jsx";
import HomeCare from "./HomeCare.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";
import { openProtectedFile } from "../utils/openProtectedFile.js";
import { appointmentHasReceipt, homeCareHasReceipt, labHasReceipt } from "../utils/receipts.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("../utils/openProtectedFile.js", () => ({ openProtectedFile: vi.fn(), shareProtectedFile: vi.fn() }));

const patient = { role: "patient", fullName: "Ravi Kumar" };
const signIn = (user) => localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user }));
const renderPage = (page) => render(
  <AppProviders>
    <MemoryRouter>{page}</MemoryRouter>
  </AppProviders>,
);
// Answers GET calls by path; anything else (the signed-in user check, the navbar) gets the patient.
const answerGets = (routes) => api.get.mockImplementation((path) => {
  const match = Object.keys(routes).find((prefix) => path.startsWith(prefix));
  return Promise.resolve(match ? routes[match] : { user: patient });
});

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("blood donors", () => {
  it("asks visitors to sign in before they can donate or ask for blood", async () => {
    answerGets({});
    renderPage(<Blood />);
    expect(await screen.findByRole("heading", { name: "Blood donors near you" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "create an account" })).toHaveAttribute("href", "/register");
    expect(api.get).not.toHaveBeenCalledWith("/blood/donor", expect.anything());
  });

  it("lets a donor answer a nearby request and shows the family's phone", async () => {
    signIn(patient);
    answerGets({
      "/blood/donor": { donor: { bloodGroup: "O+", city: "Gorakhpur", donations: 2, isAvailable: true, canDonateNow: true, latitude: 26.7, longitude: 83.3 } },
      "/blood/requests/mine": { requests: [] },
      "/blood/requests/nearby": { requests: [{ _id: "r1", bloodGroup: "O+", units: 2, patientName: "Sita", hospital: "BRD Medical College", city: "Gorakhpur", distance: 3, neededBy: new Date().toISOString(), answered: false }] },
    });
    api.post.mockResolvedValue({ message: "Thank you! The family has your number.", contactPhone: "9876500011" });
    renderPage(<Blood />);

    expect(await screen.findByText("You are a blood donor")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "I can donate" }));

    expect(await screen.findByText("Thank you! The family has your number. Phone: 9876500011")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/blood/requests/r1/respond", {}, { token: "test-token" });
  });
});

describe("care plans", () => {
  it("sends a request to join a plan", async () => {
    signIn(patient);
    answerGets({
      "/care-plans/mine": { enrollments: [] },
      "/care-plans": { plans: [{ _id: "p1", name: "Diabetes Care", condition: "diabetes", description: "Sugar under control", benefits: ["Monthly doctor call"], monthlyPrice: 499 }], months: [1, 3, 6, 12] },
      "/family": { members: [] },
    });
    api.post.mockResolvedValue({ message: "Request sent. Our care team will call you." });
    renderPage(<CarePlans />);

    fireEvent.click(await screen.findByRole("button", { name: "Join" }));
    expect(screen.getByRole("option", { name: "3 months · ₹1497" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByText("Request sent. Our care team will call you.")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/care-plans/enroll", expect.objectContaining({ planId: "p1", months: 3 }), { token: "test-token" });
  });

  it("asks visitors to sign in before joining", async () => {
    answerGets({ "/care-plans": { plans: [{ _id: "p1", name: "BP Care", condition: "blood_pressure", description: "", benefits: [], monthlyPrice: 299 }] } });
    renderPage(<CarePlans />);
    fireEvent.click(await screen.findByRole("button", { name: "Join" }));
    expect(screen.getByText(/with a patient account to join BP Care/)).toBeInTheDocument();
  });
});

describe("Ayushman hospitals", () => {
  it("lists hospitals and filters to those taking the Ayushman card", async () => {
    answerGets({ "/hospitals": { hospitals: [{ _id: "h1", name: "District Hospital", type: "government", address: "Civil Lines", city: "Gorakhpur", acceptsAyushman: true, emergency24x7: true, specialties: ["Cardiology"], phone: "0551222333", distance: null }] } });
    renderPage(<AyushmanHospitals />);

    expect(await screen.findByRole("heading", { name: "District Hospital" })).toBeInTheDocument();
    expect(screen.getByText("Ayushman card accepted")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:0551222333");

    fireEvent.click(screen.getByRole("checkbox", { name: "Ayushman card only" }));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(expect.stringContaining("ayushman=true"), expect.anything()));
  });

  it("points to the official list when nothing is listed yet", async () => {
    answerGets({ "/hospitals": { hospitals: [] } });
    renderPage(<AyushmanHospitals />);
    expect(await screen.findByText(/No hospitals listed here yet/)).toBeInTheDocument();
  });
});

describe("payment receipts", () => {
  it("are offered only once the booking is paid", () => {
    expect(labHasReceipt({ paymentMethod: "cod", status: "confirmed" })).toBe(false);
    expect(labHasReceipt({ paymentMethod: "cod", status: "report_ready" })).toBe(true);
    expect(labHasReceipt({ paymentMethod: "online", paymentStatus: "paid", status: "pending" })).toBe(true);
    expect(appointmentHasReceipt({ paymentMethod: "direct", status: "confirmed" })).toBe(false);
    expect(appointmentHasReceipt({ paymentMethod: "direct", status: "completed" })).toBe(true);
    expect(appointmentHasReceipt({ paymentMethod: "online", paymentStatus: "refunded", status: "cancelled" })).toBe(true);
    expect(homeCareHasReceipt({ status: "assigned" })).toBe(false);
    expect(homeCareHasReceipt({ status: "completed" })).toBe(true);
  });

  it("opens the home care receipt after the visit", async () => {
    signIn(patient);
    answerGets({
      "/home-care/services": { services: [] },
      "/home-care/bookings": { bookings: [
        { _id: "b1", service: "s1", serviceName: "Nursing visit", sessions: 2, total: 1200, scheduledAt: new Date().toISOString(), status: "completed" },
        { _id: "b2", service: "s1", serviceName: "Physiotherapy", sessions: 1, total: 700, scheduledAt: new Date().toISOString(), status: "assigned" },
      ] },
      "/family": { members: [] },
    });
    openProtectedFile.mockResolvedValue();
    renderPage(<HomeCare />);

    const buttons = await screen.findAllByRole("button", { name: "Download receipt" });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(openProtectedFile).toHaveBeenCalledWith("/home-care/bookings/b1/receipt", "test-token"));
  });
});
