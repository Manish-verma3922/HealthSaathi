// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TrackOrder from "./TrackOrder.jsx";
import StoreOrders from "./StoreOrders.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock("../components/map/LazyMapView", () => ({ default: () => <div data-testid="map" /> }));

const order = {
  _id: "order-1",
  status: "assigned",
  deliveryCode: "4821",
  subtotal: 70,
  createdAt: "2026-10-23T10:00:00.000Z",
  items: [{ medicine: "medicine-1", name: "Paracetamol 500mg", quantity: 2, lineTotal: 70 }],
  delivery: { mode: "address", address: "House 5, Golghar, Gorakhpur" },
  pharmacy: { name: "Gorakhpur Care Pharmacy", address: "Station Road" },
  customer: { fullName: "Test Patient", mobile: "9876543210" },
};

const tracking = {
  status: "assigned",
  store: { latitude: 26.766, longitude: 83.364, name: "Gorakhpur Care Pharmacy" },
  destination: { latitude: 26.77, longitude: 83.38, label: "House 5, Golghar, Gorakhpur" },
  rider: { name: "Ravi", mobile: "9000000101", vehicle: "bike · UP53AB1234", location: { latitude: 26.772, longitude: 83.365 }, isLive: true },
  route: { coordinates: [[26.772, 83.365], [26.766, 83.364], [26.77, 83.38]], distanceKm: 4.6, durationMinutes: 9, isApproximate: false },
};

const signIn = (role) =>
  localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: { role, fullName: "Tester" } }));

describe("delivery flow screens", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("shows the patient their delivery code, rider and live route", async () => {
    signIn("patient");
    api.get.mockImplementation((path) =>
      Promise.resolve(path === "/auth/me" ? { user: { role: "patient", fullName: "Tester" } } : { order, tracking }));
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/my-orders/order-1/track"]}>
          <Routes>
            <Route path="/my-orders/:orderId/track" element={<TrackOrder />} />
          </Routes>
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText("4821")).toBeInTheDocument();
    expect(screen.getByText("Ravi")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Call 9000000101/ })).toHaveAttribute("href", "tel:9000000101");
    expect(screen.getByText(/4.6 km to go/)).toBeInTheDocument();
    expect(screen.getByTestId("map")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/orders/order-1/tracking", expect.objectContaining({ token: "test-token" }));
  });

  it("lets a store accept a new order", async () => {
    signIn("medical_store");
    let status = "requested";
    api.get.mockImplementation((path) =>
      Promise.resolve(path === "/auth/me"
        ? { user: { role: "medical_store", fullName: "Tester" } }
        : { orders: [{ ...order, status }] }));
    api.patch.mockImplementation(() => {
      status = "accepted";
      return Promise.resolve({ order: { ...order, status } });
    });
    render(
      <AppProviders>
        <MemoryRouter>
          <StoreOrders />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));

    expect(await screen.findByRole("tab", { name: "In progress (1)" })).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/store/orders/order-1/accept", undefined, { token: "test-token" });
  });
});
