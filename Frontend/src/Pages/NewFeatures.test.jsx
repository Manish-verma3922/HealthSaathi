// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Family from "./Family.jsx";
import HealthRecords from "./HealthRecords.jsx";
import Earnings from "./Earnings.jsx";
import ReviewForm from "../components/reviews/ReviewForm.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const signIn = (user) => localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user }));
const patient = { role: "patient", fullName: "Ravi Kumar" };
const renderPage = (page, path = "/") => render(
  <AppProviders>
    <MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>
  </AppProviders>,
);

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe("family members", () => {
  it("adds a family member", async () => {
    signIn(patient);
    let members = [];
    api.get.mockImplementation((path) => Promise.resolve(path === "/family" ? { members } : { user: patient }));
    api.post.mockImplementation((_path, body) => {
      members = [{ _id: "m1", ...body, allergies: [] }];
      return Promise.resolve({ message: "Kamla Devi was added to your family." });
    });
    renderPage(<Family />);

    fireEvent.click(await screen.findByRole("button", { name: /Add family member/ }));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Kamla Devi" } });
    fireEvent.change(screen.getByLabelText("Relation"), { target: { value: "mother" } });
    fireEvent.change(screen.getByLabelText("Blood group"), { target: { value: "B+" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Kamla Devi was added to your family.")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Kamla Devi" })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/family", expect.objectContaining({ fullName: "Kamla Devi", relation: "mother", bloodGroup: "B+" }), { token: "test-token" });
  });
});

describe("health records", () => {
  it("shows allergies, reports and past consultations", async () => {
    signIn(patient);
    api.get.mockImplementation((path) => {
      if (path === "/family") return Promise.resolve({ members: [] });
      if (path.startsWith("/health-records")) {
        return Promise.resolve({
          person: {
            fullName: "Ravi Kumar", relation: "self", age: 36, gender: "male", bloodGroup: "O+", heightCm: 172, weightKg: 70,
            allergies: ["Penicillin"], chronicConditions: ["Asthma"], currentMedications: [], emergencyContact: { name: "Sita", phone: "9876543210", relation: "Wife" },
          },
          records: [{ _id: "r1", title: "CBC test", category: "lab_report", recordDate: "2026-10-01" }],
          consultations: [{ _id: "a1", status: "completed", scheduledAt: "2026-10-02", doctor: { name: "Dr. Rx", specialization: "General" }, doctorNote: "Rest well" }],
          uploadedPrescriptions: [],
        });
      }
      return Promise.resolve({ user: patient });
    });
    renderPage(<HealthRecords />, "/health-records");

    expect(await screen.findByText("Penicillin")).toBeInTheDocument();
    expect(screen.getByText("36 years · Male · O+ · 172 cm · 70 kg")).toBeInTheDocument();
    expect(screen.getByText("CBC test")).toBeInTheDocument();
    expect(screen.getByText("Advice: Rest well")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Myself" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("earnings", () => {
  it("shows a doctor's earnings, commission and payout due", async () => {
    signIn({ role: "doctor", fullName: "Dr. Rx" });
    api.get.mockImplementation((path) => (path.startsWith("/earnings/me")
      ? Promise.resolve({
        period: "30d",
        rates: { doctorCommissionPercent: 10, storeCommissionPercent: 8, riderPayPerDelivery: 30 },
        summary: { count: 2, gross: 1000, commission: 100, net: 900, collectedDirectly: 0, cashToHandOver: 0 },
        balance: { owed: 900, paidOut: 500, due: 400 },
        rows: [{ id: "a1", date: "2026-10-02", label: "Consultation · Asha", detail: "Online", gross: 500, commission: 50, net: 450, collectedBy: "platform" }],
        payouts: [{ _id: "p1", amount: 500, reference: "UTR1", paidAt: "2026-10-05" }],
      })
      : Promise.resolve({ user: { role: "doctor" } })));
    renderPage(<Earnings />);

    expect(await screen.findByText("Payout due to you")).toBeInTheDocument();
    expect(screen.getByText("₹400.00")).toBeInTheDocument();
    expect(screen.getByText("Consultation · Asha")).toBeInTheDocument();
    expect(screen.getByText(/You keep 90% of each consultation fee/)).toBeInTheDocument();
  });

  it("shows a rider the cash they hold and warns when it is over the limit", async () => {
    signIn({ role: "delivery_boy", fullName: "Raju" });
    api.get.mockImplementation((path) => (path.startsWith("/earnings/me")
      ? Promise.resolve({
        period: "30d",
        rates: { doctorCommissionPercent: 10, storeCommissionPercent: 8, riderPayPerDelivery: 30 },
        summary: { count: 3, gross: 90, commission: 0, net: 90, collectedDirectly: 0, cashToHandOver: 5200 },
        balance: { owed: 90, paidOut: 0, due: 90 },
        rows: [],
        payouts: [],
        cash: { collected: 6200, deposited: 1000, inHand: 5200, limit: 5000, overLimit: true },
        deposits: [{ _id: "d1", amount: 1000, reference: "UPI 9", receivedAt: "2026-10-05" }],
      })
      : Promise.resolve({ user: { role: "delivery_boy" } })));
    renderPage(<Earnings />);

    expect(await screen.findByText("Cash with you")).toBeInTheDocument();
    expect(screen.getByText("Collected ₹6,200.00 · handed over ₹1,000.00")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(/Hand it over to Health Saathi/);
    expect(screen.getByText("Cash handed over")).toBeInTheDocument();
  });
});

describe("reviews", () => {
  it("lets a verified patient rate a doctor", async () => {
    api.get.mockResolvedValue({ review: null, canReview: true });
    api.put.mockResolvedValue({ message: "Thank you! Your review is saved.", review: { rating: 4, comment: "Helpful" } });
    renderPage(<ReviewForm targetType="doctor" target="d1" token="test-token" title="How was your consultation?" />);

    expect(await screen.findByText("How was your consultation?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    fireEvent.change(screen.getByLabelText("Your review (optional)"), { target: { value: "Helpful" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByText("Thank you! Your review is saved.")).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith("/reviews", { targetType: "doctor", target: "d1", rating: 4, comment: "Helpful" }, { token: "test-token" });
  });

  it("shows nothing to patients who cannot review yet", async () => {
    api.get.mockResolvedValue({ review: null, canReview: false });
    const { container } = renderPage(<ReviewForm targetType="doctor" target="d1" token="test-token" title="Rate" />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container).toBeEmptyDOMElement();
  });
});
