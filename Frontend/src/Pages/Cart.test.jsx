// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Cart from "./Cart.jsx";
import AppProviders from "../test/AppProviders.jsx";

const renderCart = () =>
  render(
    <AppProviders>
      <MemoryRouter>
        <Cart />
      </MemoryRouter>
    </AppProviders>,
  );

const paracetamol = {
  id: "64b000000000000000000002",
  name: "Paracetamol 500mg",
  brand: "Cipla",
  category: "Pain Relief",
  price: 35,
  originalPrice: 42,
  image: "",
  storeId: "64a000000000000000000001",
  storeName: "Gorakhpur Care Pharmacy",
  inStock: true,
  prescriptionRequired: false,
  packSize: "10 tablets",
};

describe("shopping cart", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("updates quantities and persists cart changes across page mounts", () => {
    localStorage.setItem(
      "healthSaathiCart",
      JSON.stringify([{ ...paracetamol, quantity: 1 }]),
    );

    const { unmount } = renderCart();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Increase Paracetamol 500mg quantity",
      }),
    );

    expect(
      within(screen.getByRole("article")).getByText("2", { selector: "span" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("₹70")).toHaveLength(3);
    expect(JSON.parse(localStorage.getItem("healthSaathiCart"))[0].quantity).toBe(
      2,
    );

    unmount();
    renderCart();
    expect(
      within(screen.getByRole("article")).getByText("2", { selector: "span" }),
    ).toBeInTheDocument();
  });

  it("removes an item and displays the empty-cart action", () => {
    localStorage.setItem(
      "healthSaathiCart",
      JSON.stringify([{ ...paracetamol, quantity: 1 }]),
    );
    renderCart();

    fireEvent.click(
      within(screen.getByRole("article")).getByRole("button", {
        name: "Remove Paracetamol 500mg",
      }),
    );

    expect(screen.getByRole("heading", { name: "Your cart is empty" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Browse medicines/ })).toHaveAttribute(
      "href",
      "/medicines",
    );
  });
});
