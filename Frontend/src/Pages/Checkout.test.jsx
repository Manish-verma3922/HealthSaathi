// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Checkout from "./Checkout.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";
import { medicines, setupApiFixtures } from "../test/apiFixtures.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const rxMedicine = medicines[0];
const cartWith = (medicine, quantity = 1) => [{
  ...medicine,
  id: medicine._id,
  storeId: medicine.pharmacy._id,
  storeName: medicine.pharmacy.name,
  inStock: true,
  quantity,
}];

const renderCheckout = () => render(
  <AppProviders>
    <MemoryRouter initialEntries={["/checkout"]}>
      <Checkout />
    </MemoryRouter>
  </AppProviders>,
);

describe("checkout", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    setupApiFixtures(api);
    const fixtureGet = api.get.getMockImplementation();
    api.get.mockImplementation((path, options) => (path === "/payments/config"
      ? Promise.resolve({ methods: { cod: true, online: false }, delivery: { fee: 30, freeAbove: 499 } })
      : fixtureGet(path, options)));
  });

  it("asks guests to sign in", () => {
    localStorage.setItem("healthSaathiCart", JSON.stringify(cartWith(rxMedicine)));
    renderCheckout();
    expect(screen.getByRole("heading", { name: "Sign in to place your order" })).toBeInTheDocument();
  });

  it("adds the delivery fee and needs a prescription for Rx medicines", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: { role: "patient", fullName: "Test" } }));
    localStorage.setItem("healthSaathiCart", JSON.stringify(cartWith(rxMedicine, 2)));
    api.post.mockResolvedValue({
      prescription: { _id: "prescription-1", fileName: "prescription.pdf", mimeType: "application/pdf" },
    });
    renderCheckout();

    // ₹120 × 2 = ₹240, below the ₹499 free-delivery threshold.
    expect(await screen.findByText("₹30")).toBeInTheDocument();
    expect(screen.getByText("₹270")).toBeInTheDocument();
    expect(screen.getByText("Add ₹259 more for free delivery.")).toBeInTheDocument();
    const placeOrderButton = screen.getByRole("button", { name: /Place order/ });
    expect(placeOrderButton).toBeDisabled();
    expect(screen.getByText("Upload your prescription for the medicines marked Rx.")).toBeInTheDocument();

    const prescriptionInput = screen.getByLabelText("Select prescription file");
    fireEvent.change(prescriptionInput, {
      target: { files: [new File(["not a prescription"], "notes.txt", { type: "text/plain" })] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a PDF, JPG or PNG file.");
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(prescriptionInput, {
      target: { files: [new File(["%PDF-1.4 sample"], "prescription.pdf", { type: "application/pdf" })] },
    });
    expect(await screen.findByText("✓ Uploaded: prescription.pdf")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      "/prescriptions",
      expect.objectContaining({ fileName: "prescription.pdf", data: expect.stringMatching(/^data:application\/pdf;base64,/) }),
      { token: "test-token" },
    );
    // The prescription step is done; the next missing detail is the address.
    expect(screen.getByText(/Enter your full delivery address/)).toBeInTheDocument();
  }, 15000);
});
