// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PrescriptionOrder from "./PrescriptionOrder.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const patient = { role: "patient", fullName: "Test Patient" };
const pharmacy = { _id: "64a000000000000000000001", name: "Rx Pharmacy", address: "Golghar", distance: 1.2 };
const medicine = (id, name, price, extra = {}) => ({
  _id: id, name, brand: "Test", price, packSize: "10 tablets", stockQuantity: 5, prescriptionRequired: false, ...extra,
});

const Destination = () => {
  const location = useLocation();
  return <p>Checkout {location.search}</p>;
};

describe("ordering from a prescription", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: patient }));
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: patient });
      if (path.startsWith("/appointments/appointment-1/prescription/pharmacies")) {
        return Promise.resolve({
          available: true,
          appointment: {
            _id: "appointment-1",
            doctor: { name: "Dr. Rx" },
            ePrescription: {
              file: "rx-file-1",
              items: [{ name: "Paracetamol 650", dosage: "1 tablet" }, { name: "Azithromycin 500" }, { name: "Rare Syrup" }],
            },
          },
          pharmacies: [{
            pharmacy,
            matches: [
              { itemIndex: 0, exact: true, medicine: medicine("64b000000000000000000001", "Paracetamol 650", 30) },
              { itemIndex: 1, exact: false, medicine: medicine("64b000000000000000000002", "Azithromycin 500mg", 120, { prescriptionRequired: true }) },
            ],
            missing: [2],
            total: 150,
          }],
        });
      }
      return Promise.reject(new Error(`Unexpected API request: ${path}`));
    });
  });

  it("fills the cart from the chosen pharmacy and attaches the prescription", async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/prescriptions/appointment-1/order"]}>
          <Routes>
            <Route path="/prescriptions/:appointmentId/order" element={<PrescriptionOrder />} />
            <Route path="/checkout" element={<Destination />} />
          </Routes>
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText("2 of 3 available")).toBeInTheDocument();
    expect(screen.getByText("Rare Syrup — not available here")).toBeInTheDocument();
    expect(screen.getByText(/Closest match for “Azithromycin 500”/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add to cart & checkout" }));

    expect(await screen.findByText("Checkout ?prescription=rx-file-1")).toBeInTheDocument();
    const cart = JSON.parse(localStorage.getItem("healthSaathiCart"));
    expect(cart.map((item) => [item.id, item.quantity, item.storeId])).toEqual([
      ["64b000000000000000000001", 1, pharmacy._id],
      ["64b000000000000000000002", 1, pharmacy._id],
    ]);
  });
});
