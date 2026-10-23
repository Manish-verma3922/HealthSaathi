// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MyOrders from "./MyOrders.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const patient = { role: "patient", fullName: "Test Patient" };
const order = {
  _id: "order-1",
  createdAt: "2026-10-20T10:00:00.000Z",
  pharmacy: { name: "Gorakhpur Care Pharmacy" },
  items: [{ medicine: "medicine-1", name: "Paracetamol 500mg", quantity: 2, lineTotal: 70 }],
  subtotal: 70,
  delivery: { mode: "address", address: "House 1, Gorakhpur" },
  status: "requested",
};

const renderPage = () =>
  render(
    <AppProviders>
      <MemoryRouter>
        <MyOrders />
      </MemoryRouter>
    </AppProviders>,
  );

describe("my orders", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.get.mockImplementation((path) =>
      Promise.resolve(path === "/auth/me" ? { user: patient } : { orders: [order] }),
    );
    api.patch.mockResolvedValue({ order: { ...order, status: "cancelled" } });
  });

  it("asks guests to sign in", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Sign in to see your orders" })).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("lists the patient's orders and cancels a requested order", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: patient }));
    renderPage();

    expect(await screen.findByText("Gorakhpur Care Pharmacy")).toBeInTheDocument();
    expect(screen.getByText("Subtotal ₹70")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));

    expect(await screen.findByText("cancelled")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/orders/order-1/cancel", undefined, { token: "test-token" });
    expect(screen.queryByRole("button", { name: "Cancel order" })).not.toBeInTheDocument();
  });
});
