// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Ambulance from "./Ambulance.jsx";
import AmbulanceTrip from "./AmbulanceTrip.jsx";
import SharedAmbulanceTrack from "./SharedAmbulanceTrack.jsx";
import AmbulancePartner from "./AmbulancePartner.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  API_BASE_URL: "http://localhost:5000/api",
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("../components/map/LazyMapView", () => ({ default: () => <div data-testid="map" /> }));
vi.mock("../components/map/PinPicker", () => ({
  default: ({ onChange, kind }) => (
    <button type="button" onClick={() => onChange(kind === "hospital" ? { latitude: 26.8, longitude: 83.4 } : { latitude: 26.76, longitude: 83.37 })}>
      Drop {kind} pin
    </button>
  ),
}));

const signIn = (role, extra = {}) =>
  localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "user-token", user: { _id: "u1", role, fullName: "Ravi Kumar", mobile: "9333300001", ...extra } }));

const renderAt = (path) =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/ambulance" element={<Ambulance />} />
          <Route path="/ambulance/:bookingId" element={<AmbulanceTrip />} />
          <Route path="/track/ambulance/:token" element={<SharedAmbulanceTrack />} />
          <Route path="/ambulance-partner" element={<AmbulancePartner />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );

const tracking = (overrides = {}) => ({
  status: "accepted",
  isEmergency: false,
  ambulanceType: "bls",
  pickup: { latitude: 26.76, longitude: 83.37, address: "12 Test Street" },
  destination: { latitude: 26.8, longitude: 83.4, name: "District Hospital" },
  ambulance: { latitude: 26.77, longitude: 83.38, updatedAt: new Date().toISOString(), isLive: true },
  route: { coordinates: [[26.77, 83.38], [26.76, 83.37]], distanceKm: 1.6 },
  eta: { minutes: 6, to: "pickup" },
  crew: { vehicleNumber: "UP53CD5678", type: "bls", providerName: "City Ambulance", driverName: "Kamal Prasad", driverMobile: "9876500003" },
  timeline: [{ status: "searching", at: new Date().toISOString() }, { status: "accepted", at: new Date().toISOString() }],
  hasOpenSafetyAlert: false,
  ...overrides,
});

describe("ambulance", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("always shows 108 and 112, even to visitors", async () => {
    api.get.mockResolvedValue({});
    renderAt("/ambulance");
    expect(screen.getByRole("link", { name: /Call 108/ })).toHaveAttribute("href", "tel:108");
    expect(screen.getByRole("link", { name: /Call 112/ })).toHaveAttribute("href", "tel:112");
    expect(screen.getByText(/Sign in as a patient/)).toBeInTheDocument();
  });

  it("books an ambulance with a fixed fare and opens the tracking page", async () => {
    signIn("patient");
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "u1", role: "patient", fullName: "Ravi Kumar", mobile: "9333300001" } });
      if (path === "/ambulance/bookings") return Promise.resolve({ bookings: [] });
      if (path === "/ambulance/info") return Promise.resolve({ fares: { bls: { baseFare: 500, perKm: 20 }, als: { baseFare: 1500, perKm: 40 } } });
      if (path === "/family") return Promise.resolve({ members: [{ _id: "m1", fullName: "Kamla Devi", relation: "mother" }] });
      if (path.startsWith("/ambulance/bookings/b1")) return Promise.resolve({ booking: { _id: "b1", patientName: "Kamla Devi", status: "searching", fare: { estimate: 620 }, tracking: tracking({ status: "searching", crew: null, ambulance: null, eta: null, route: null }) } });
      return Promise.resolve({});
    });
    api.post.mockImplementation((path) => {
      if (path === "/ambulance/estimate") return Promise.resolve({ fare: { baseFare: 500, perKm: 20, distanceKm: 6, estimate: 620 } });
      if (path === "/ambulance/bookings") return Promise.resolve({ booking: { _id: "b1" } });
      return Promise.resolve({});
    });
    renderAt("/ambulance");

    const form = await screen.findByRole("form", { name: "Book an ambulance" });
    fireEvent.click(within(form).getByText("Advanced Life Support (ALS)"));
    fireEvent.change(within(form).getByLabelText("Patient"), { target: { value: "m1" } });
    fireEvent.click(within(form).getByRole("button", { name: "Drop pickup pin" }));
    fireEvent.click(within(form).getByRole("button", { name: "Drop hospital pin" }));
    fireEvent.change(within(form).getByLabelText("Hospital name"), { target: { value: "District Hospital" } });
    expect(await within(form).findByText("₹620")).toBeInTheDocument();
    expect(within(form).getByText(/cannot charge more/)).toBeInTheDocument();

    fireEvent.click(within(form).getByRole("button", { name: "Book ambulance" }));
    expect(await screen.findByText("Finding the nearest ambulance")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/ambulance/bookings", expect.objectContaining({
      ambulanceType: "als",
      memberId: "m1",
      pickup: expect.objectContaining({ latitude: 26.76, longitude: 83.37 }),
      destination: { latitude: 26.8, longitude: 83.4, name: "District Hospital" },
      contactMobile: "9333300001",
      shareMedicalInfo: true,
    }), { token: "user-token" });
  });

  it("shows the patient the crew, pickup code and a family link to share", async () => {
    signIn("patient");
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "u1", role: "patient", fullName: "Ravi Kumar" } });
      return Promise.resolve({
        booking: {
          _id: "b1", patientName: "Ravi Kumar", status: "accepted", pickupCode: "4821", sharePath: "/track/ambulance/abc123",
          fare: { estimate: 620, distanceKm: 6, perKm: 20 }, medicalInfoShared: true, tracking: tracking(),
        },
      });
    });
    api.post.mockResolvedValue({ message: "Health Saathi's team has been alerted. If you are in danger, call 112 now." });
    vi.spyOn(window, "prompt").mockReturnValue("Driver asking for more money");
    renderAt("/ambulance/b1");

    expect(await screen.findByText("Ambulance is on the way")).toBeInTheDocument();
    expect(screen.getByText("6 min")).toBeInTheDocument();
    expect(screen.getByText("UP53CD5678")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Call driver/ })).toHaveAttribute("href", "tel:9876500003");
    expect(screen.getByText("4821")).toBeInTheDocument();
    expect(screen.getByText(`${window.location.origin}/track/ambulance/abc123`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /WhatsApp/ }).getAttribute("href")).toContain(encodeURIComponent("/track/ambulance/abc123"));

    fireEvent.click(screen.getByRole("button", { name: "Raise safety alert" }));
    expect(await screen.findByText(/team has been alerted/)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/ambulance/bookings/b1/safety", { message: "Driver asking for more money" }, { token: "user-token" });
  });

  it("lets family follow the ambulance from the shared link without signing in", async () => {
    api.get.mockImplementation((path) => {
      if (path === "/ambulance/track/abc123") {
        return Promise.resolve({ patientFirstName: "Ravi", tracking: tracking({ status: "on_trip", eta: { minutes: 12, to: "destination" }, crew: { vehicleNumber: "UP53CD5678", type: "bls", providerName: "City Ambulance", driverName: "Kamal" } }) });
      }
      return Promise.resolve({});
    });
    renderAt("/track/ambulance/abc123");

    expect(await screen.findByRole("heading", { name: "Ambulance for Ravi" })).toBeInTheDocument();
    expect(screen.getByText("On the way to hospital")).toBeInTheDocument();
    expect(screen.getByText("12 min")).toBeInTheDocument();
    expect(screen.getByText("UP53CD5678")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Call driver/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Raise safety alert" })).toBeInTheDocument();
  });

  it("warns when the ambulance's location stops updating", async () => {
    api.get.mockResolvedValue({
      patientFirstName: "Ravi",
      tracking: tracking({ ambulance: { latitude: 26.77, longitude: 83.38, updatedAt: new Date(Date.now() - 5 * 60_000).toISOString(), isLive: false } }),
    });
    renderAt("/track/ambulance/abc123");
    expect(await screen.findByText(/location stopped updating/)).toBeInTheDocument();
  });

  it("lets a crew accept a request and start the trip with the pickup code", async () => {
    signIn("ambulance_provider");
    const vehicle = {
      _id: "v1", vehicleNumber: "UP53CD5678", type: "bls", status: "approved", isOnline: true, driver: { name: "Kamal Prasad" },
      documents: [], missingDocuments: [], currentLocation: { latitude: 26.77, longitude: 83.38, updatedAt: new Date().toISOString() },
    };
    let stage = "offer";
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "u1", role: "ambulance_provider", fullName: "Kamal" } });
      const offer = { _id: "b1", status: "searching", isEmergency: true, ambulanceType: "any", pickup: { latitude: 26.76, longitude: 83.37, address: "12 Test Street" }, fare: { estimate: 500, distanceKm: null }, offeredVehicle: "v1", offerExpiresAt: new Date(Date.now() + 30_000).toISOString() };
      const trip = { _id: "b1", status: "arrived", patientName: "Ravi Kumar", contactMobile: "9333300001", vehicle: "v1", pickup: offer.pickup, medicalInfo: { consent: true, bloodGroup: "B+", allergies: ["Penicillin"] } };
      return Promise.resolve({
        profile: { providerName: "City Ambulance", isApproved: true },
        vehicles: [vehicle],
        requiredDocuments: ["rc"],
        offers: stage === "offer" ? [offer] : [],
        activeTrips: stage === "trip" ? [trip] : [],
        recentTrips: [],
      });
    });
    api.post.mockImplementation((path) => {
      if (path.endsWith("/accept")) stage = "trip";
      return Promise.resolve({ message: "ok" });
    });
    api.patch.mockResolvedValue({ message: "Trip started. Drive safely." });
    renderAt("/ambulance-partner");

    expect(await screen.findByText(/Emergency request/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(api.post).toHaveBeenCalledWith("/ambulance-partner/offers/b1/accept", { vehicleId: "v1" }, { token: "user-token" });

    expect(await screen.findByRole("heading", { name: "Ravi Kumar" })).toBeInTheDocument();
    expect(screen.getByText("Allergies: Penicillin")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Call patient/ })).toHaveAttribute("href", "tel:9333300001");
    const start = screen.getByRole("button", { name: "Start trip" });
    expect(start).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Pickup code from the patient"), { target: { value: "48a21" } });
    fireEvent.click(start);
    expect(await screen.findByText("Trip started. Drive safely.")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/ambulance-partner/trips/b1/start", { code: "4821" }, { token: "user-token" });
  });
});
