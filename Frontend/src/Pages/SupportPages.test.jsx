// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Contact from "./Contact.jsx";
import HelpCenter from "./HelpCenter.jsx";
import RefundPolicy from "./RefundPolicy.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const renderPage = (page) => render(
  <AppProviders>
    <MemoryRouter>{page}</MemoryRouter>
  </AppProviders>,
);

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  api.get.mockResolvedValue({});
});

describe("contact us", () => {
  it("sends a message and shows the reference number", async () => {
    api.post.mockResolvedValue({ message: "Thank you! Your reference is HS-ABC234.", reference: "HS-ABC234" });
    renderPage(<Contact />);

    expect(screen.getByRole("heading", { name: "Contact us" })).toBeInTheDocument();
    expect(screen.getByText(/Medical emergency\?/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Asha Verma" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "asha@example.com" } });
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "payment" } });
    fireEvent.change(screen.getByLabelText("Order or appointment number (optional)"), { target: { value: "Order #A1B2C3" } });
    fireEvent.change(screen.getByLabelText("How can we help?"), { target: { value: "My refund has not arrived yet." } });
    fireEvent.click(screen.getByRole("button", { name: /Send message/ }));

    expect(await screen.findByText("HS-ABC234")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/contact", expect.objectContaining({
      name: "Asha Verma", email: "asha@example.com", topic: "payment", relatedId: "Order #A1B2C3",
    }), {});
  });
});

describe("help center", () => {
  it("filters answers by search", () => {
    renderPage(<HelpCenter />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search help articles" }), { target: { value: "reschedule" } });
    expect(screen.getByText("Can I change my appointment time?")).toBeInTheDocument();
    expect(screen.queryByText("Which payment methods are accepted?")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search help articles" }), { target: { value: "zzzz" } });
    expect(screen.getByText(/No answers match/)).toBeInTheDocument();
  });
});

describe("refund policy", () => {
  it("explains refunds for orders and consultations", () => {
    renderPage(<RefundPolicy />);
    expect(screen.getByRole("heading", { name: "Refund & Cancellation Policy" })).toBeInTheDocument();
    expect(screen.getByText(/usually reach your account within 5–7 working days/)).toBeInTheDocument();
  });
});
