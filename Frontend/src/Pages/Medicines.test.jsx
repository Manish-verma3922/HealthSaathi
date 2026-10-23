// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Medicines from "./Medicines.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { setupApiFixtures } from "../test/apiFixtures.js";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

describe("medicine prescription checkout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupApiFixtures(api);
  });

  afterEach(() => {
    cleanup();
  });

  it("does not submit prescription medicines until prescription review is connected", async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/medicines?checkout=1"]}>
          <Medicines />
        </MemoryRouter>
      </AppProviders>,
    );

    const medicineCard = (await screen.findByRole("heading", {
      name: "Azithromycin 500mg",
    })).closest(".group");

    expect(medicineCard).not.toBeNull();
    fireEvent.click(within(medicineCard).getByRole("button", { name: "Add to Cart" }));
    const placeOrderButton = screen.getByRole("button", {
      name: "Submit order request",
    });
    expect(placeOrderButton).toBeDisabled();

    const prescriptionInput = screen.getByLabelText("Select prescription file");
    fireEvent.change(prescriptionInput, {
      target: {
        files: [new File(["not a prescription"], "notes.txt", { type: "text/plain" })],
      },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "PDF, JPG, ya PNG file select karein.",
    );
    expect(placeOrderButton).toBeDisabled();

    fireEvent.change(prescriptionInput, {
      target: {
        files: [
          new File(["sample"], "prescription.pdf", { type: "application/pdf" }),
        ],
      },
    });
    expect(placeOrderButton).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Prescription-required items cannot be submitted yet",
    );
  }, 15000);

  it("loads categories and filters products by API pharmacy id", async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/medicines?store=64a000000000000000000001"]}>
          <Medicines />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByRole("heading", {
      name: "Medicines from Gorakhpur Care Pharmacy",
    })).toBeInTheDocument();
    expect(await screen.findByRole("heading", {
      name: "Azithromycin 500mg",
    })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Cetirizine 10mg" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Within 5 km" }),
    ).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Any Distance" })).toBeChecked();
  });

  it("offers API categories and applies the selected filter", async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/medicines"]}>
          <Medicines />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Antibiotics" }));

    expect(
      await screen.findByRole("heading", { name: "Azithromycin 500mg" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Paracetamol 500mg" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Heart Care" }),
    ).not.toBeInTheDocument();
  });

  it("clears stale filters when opening a store catalogue", async () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/medicines"]}>
          <Medicines />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Antibiotics" }));
    const storeCard = screen
      .getByRole("heading", { name: "City Medical Hall" })
      .closest(".group");

    fireEvent.click(
      within(storeCard).getByRole("button", { name: "Browse medicines →" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Medicines from City Medical Hall" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Cetirizine 10mg" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Azithromycin 500mg" }),
    ).not.toBeInTheDocument();
  });
});
