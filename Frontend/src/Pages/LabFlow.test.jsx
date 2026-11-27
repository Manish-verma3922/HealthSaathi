// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LabBook from "./LabBook.jsx";
import MyLabBookings from "./MyLabBookings.jsx";
import LabDashboard from "./LabDashboard.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";
import { openProtectedFile } from "../utils/openProtectedFile";

vi.mock("../api/client.js", () => ({
  API_BASE_URL: "http://localhost:5000/api",
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("../utils/openProtectedFile", () => ({ openProtectedFile: vi.fn(() => Promise.resolve()) }));
vi.mock("../components/map/PinPicker", () => ({
  default: ({ onChange }) => <button type="button" onClick={() => onChange({ latitude: 26.76, longitude: 83.37 })}>Drop pin</button>,
}));

const signIn = (role) =>
  localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "user-token", user: { _id: "u1", role, fullName: "Ravi Kumar" } }));

const renderAt = (path) =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/lab-tests/:testId/book/:labId" element={<LabBook />} />
          <Route path="/lab-bookings" element={<MyLabBookings />} />
          <Route path="/lab-bookings/:bookingId" element={<MyLabBookings />} />
          <Route path="/lab/dashboard" element={<LabDashboard />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );

const slotTime = new Date(Date.now() + 3 * 3600_000).toISOString();

describe("lab booking flow", () => {
  afterEach(cleanup);
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("books a test with home collection in a chosen slot", async () => {
    signIn("patient");
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "u1", role: "patient", fullName: "Ravi Kumar" } });
      if (path.startsWith("/lab-tests/cbc")) {
        return Promise.resolve({
          test: { _id: "t1", slug: "cbc", name: "Complete Blood Count (CBC)", fastingRequired: false },
          labs: [{ offeringId: "o1", price: 320, reportTimeHours: 12, homeCollection: true, lab: { _id: "l1", labName: "Sahi Diagnostics", labAddress: "Golghar", city: "Gorakhpur" } }],
        });
      }
      if (path.startsWith("/lab-bookings/labs/l1/slots")) {
        return Promise.resolve({ slots: [{ startsAt: slotTime, placesLeft: 2, isAvailable: true }], homeCollection: { isAvailable: true, radiusKm: 8, baseCharge: 50, perKmCharge: 10 } });
      }
      if (path === "/payments/config") return Promise.resolve({ methods: { cod: true, online: false } });
      if (path === "/family") return Promise.resolve({ members: [] });
      if (path === "/lab-bookings/b1") return Promise.resolve({ booking: { _id: "b1", status: "pending", items: [{ name: "Complete Blood Count (CBC)" }], lab: { labName: "Sahi Diagnostics" }, scheduledAt: slotTime, collectionType: "home", testsTotal: 320, collectionCharge: 50, total: 370, paymentMethod: "cod", paymentStatus: "unpaid", sharedWithDoctors: true } });
      return Promise.resolve({});
    });
    api.post.mockResolvedValue({ booking: { _id: "b1" } });
    renderAt("/lab-tests/cbc/book/l1");

    const form = await screen.findByRole("form", { name: "Book lab test" });
    expect(within(form).getByText(/From ₹50 \+ ₹10\/km, within 8 km/)).toBeInTheDocument();
    expect(within(form).getByLabelText(/Pay online now/)).toBeDisabled();
    fireEvent.click(within(form).getByRole("button", { name: "Drop pin" }));
    fireEvent.change(within(form).getByLabelText("House no., street, landmark"), { target: { value: "12 Test Street, Gorakhpur" } });
    const slotButton = within(within(form).getByRole("group", { name: "Time slot" })).getAllByRole("button")[0];
    fireEvent.click(slotButton);
    fireEvent.click(within(form).getByRole("button", { name: /Book for ₹320/ }));

    expect((await screen.findAllByText("Waiting for the lab")).length).toBeGreaterThan(0);
    expect(api.post).toHaveBeenCalledWith("/lab-bookings", expect.objectContaining({
      labId: "l1", testIds: ["t1"], collectionType: "home", scheduledAt: slotTime, address: "12 Test Street, Gorakhpur", latitude: 26.76, longitude: 83.37, paymentMethod: "cod", sharedWithDoctors: true,
    }), { token: "user-token" });
  });

  it("shows the report to download and lets the patient stop sharing it with doctors", async () => {
    signIn("patient");
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "u1", role: "patient", fullName: "Ravi Kumar" } });
      return Promise.resolve({ booking: { _id: "b1", status: "report_ready", hasReport: true, report: { verifiedBy: "Dr. A. Gupta" }, items: [{ name: "Thyroid Profile" }], lab: { labName: "Sahi Diagnostics" }, scheduledAt: slotTime, collectionType: "lab_visit", testsTotal: 400, collectionCharge: 0, total: 400, paymentMethod: "cod", paymentStatus: "unpaid", sharedWithDoctors: true } });
    });
    api.patch.mockResolvedValue({ message: "Doctors can no longer see this report." });
    renderAt("/lab-bookings/b1");

    expect(await screen.findByText("Your report is ready")).toBeInTheDocument();
    expect(screen.getByText(/Verified by Dr. A. Gupta/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Download report/ }));
    expect(openProtectedFile).toHaveBeenCalledWith("/lab-bookings/b1/report", "user-token");
    expect(screen.queryByRole("button", { name: "Cancel booking" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Doctors I consult/));
    expect(await screen.findByText("Doctors can no longer see this report.")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/lab-bookings/b1/sharing", { sharedWithDoctors: false }, { token: "user-token" });
  });

  it("lets a lab confirm a booking, set a price and needs the pathologist's check before uploading", async () => {
    signIn("lab_partner");
    let status = "pending";
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "u1", role: "lab_partner", fullName: "Lab" } });
      if (path === "/lab-partner/status") {
        return Promise.resolve({
          lab: { labName: "Sahi Diagnostics", isListed: true, homeCollection: { isAvailable: true, radiusKm: 8, baseCharge: 50, perKmCharge: 0 }, availability: { slotMinutes: 30, slotCapacity: 3, weekly: [] } },
          offerings: [],
          catalogue: [{ _id: "t1", name: "Complete Blood Count (CBC)", category: "blood" }],
          counts: { pending: 1 },
        });
      }
      if (path.startsWith("/lab-partner/bookings")) {
        return Promise.resolve({ bookings: [{ _id: "b1", status, items: [{ name: "Complete Blood Count (CBC)" }], patientName: "Ravi Kumar", patient: { mobile: "9222200050" }, scheduledAt: slotTime, collectionType: "lab_visit", total: 320, paymentMethod: "cod" }] });
      }
      return Promise.resolve({});
    });
    api.patch.mockImplementation((_path, body) => {
      status = body.status;
      return Promise.resolve({ message: "Booking updated." });
    });
    api.put.mockResolvedValue({ message: "Price saved for Complete Blood Count (CBC)." });
    renderAt("/lab/dashboard");

    expect(await screen.findByRole("tab", { name: /Bookings \(1 new\)/ })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));
    expect(api.patch).toHaveBeenCalledWith("/lab-partner/bookings/b1", { status: "confirmed" }, { token: "user-token" });
    fireEvent.click(await screen.findByRole("button", { name: "Sample collected" }));
    expect(await screen.findByLabelText("Upload report PDF")).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/pathologist has checked/));
    expect(screen.getByLabelText("Upload report PDF")).toBeEnabled();

    fireEvent.click(screen.getByRole("tab", { name: "Tests & prices" }));
    fireEvent.change(screen.getByLabelText("Price for Complete Blood Count (CBC)"), { target: { value: "320" } });
    fireEvent.click(screen.getByRole("button", { name: "Offer" }));
    expect(await screen.findByText("Price saved for Complete Blood Count (CBC).")).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith("/lab-partner/offerings/t1", { price: 320, mrp: null, homeCollection: true, isAvailable: true }, { token: "user-token" });
  });
});
