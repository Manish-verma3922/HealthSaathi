// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Cart from "./Cart.jsx";
import MedicineDetails from "./MedicineDetails.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";
import { setupApiFixtures } from "../test/apiFixtures.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

describe("medicine product details", () => {
  it("loads product information and lets the user continue to their cart", async () => {
    setupApiFixtures(api);
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/medicines/64b000000000000000000002"]}>
          <Routes>
            <Route path="/medicines/:medicineId" element={<MedicineDetails />} />
            <Route path="/cart" element={<Cart />} />
          </Routes>
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByRole("heading", {
      name: "Paracetamol 500mg",
    })).toBeInTheDocument();
    expect(screen.getByText("Product description")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(
      screen.getByText("Paracetamol 500mg added to your demo cart."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /View cart/ }));

    expect(
      screen.getByRole("heading", { name: "Shopping cart" }),
    ).toBeInTheDocument();
  });
});
