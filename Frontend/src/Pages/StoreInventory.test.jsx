// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StoreInventory from "./StoreInventory.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const paracetamol = {
  _id: "medicine-1",
  name: "Paracetamol 500mg",
  brand: "Cipla",
  category: "Pain Relief",
  packSize: "10 tablets",
  price: 35,
  originalPrice: 42,
  stockQuantity: 3,
  prescriptionRequired: false,
  isActive: true,
  image: "",
};

const renderPage = () =>
  render(
    <AppProviders>
      <MemoryRouter>
        <StoreInventory />
      </MemoryRouter>
    </AppProviders>,
  );

describe("store inventory", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: { role: "medical_store", fullName: "Owner" } }));
    api.get.mockImplementation((path) => Promise.resolve(
      path === "/store/pharmacy" ? { pharmacy: { name: "Gorakhpur Care Pharmacy", phone: "", address: "Station Road" } }
        : path === "/store/medicines" ? { medicines: [paracetamol] }
          : { user: { role: "medical_store", fullName: "Owner" } },
    ));
  });

  it("restocks a medicine and flags low stock", async () => {
    api.patch.mockResolvedValue({ medicine: { ...paracetamol, stockQuantity: 13 } });
    renderPage();

    expect(await screen.findByText("Paracetamol 500mg")).toBeInTheDocument();
    expect(screen.getByText(/1 need restocking/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add 10 Paracetamol 500mg" }));

    expect(await within(screen.getByLabelText("Paracetamol 500mg stock")).findByText("13")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/store/medicines/medicine-1/stock", { change: 10 }, { token: "test-token" });
  });

  it("adds a new medicine through the form", async () => {
    api.post.mockResolvedValue({ medicine: { ...paracetamol, _id: "medicine-2", name: "Cough Syrup", stockQuantity: 5 } });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Add medicine" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Medicine name *"), { target: { value: "Cough Syrup" } });
    fireEvent.change(within(dialog).getByLabelText("Brand *"), { target: { value: "Test" } });
    fireEvent.change(within(dialog).getByLabelText("Category *"), { target: { value: "Cold & Fever" } });
    fireEvent.change(within(dialog).getByLabelText("Selling price (₹) *"), { target: { value: "90" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add medicine" }));

    expect(await screen.findByText("Cough Syrup")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      "/store/medicines",
      expect.objectContaining({ name: "Cough Syrup", brand: "Test", category: "Cold & Fever", price: "90" }),
      { token: "test-token" },
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
