// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Doctors from "./Doctors.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";
import { setupApiFixtures } from "../test/apiFixtures.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

describe("doctor directory", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    setupApiFixtures(api);
    api.post.mockResolvedValue({
      appointment: { _id: "appointment-1" },
    });
  });

  it("requires a patient session to submit an appointment request", async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <Doctors />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Book Appointment" }),
    );

    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.getByRole("button", { name: "Submit request" })).toBeDisabled();
  });

  it("submits an appointment request for an authenticated patient", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({
      token: "test-token",
      user: { role: "patient", fullName: "Test Patient" },
    }));
    render(
      <AppProviders>
        <MemoryRouter>
          <Doctors />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Book Appointment" }),
    );
    expect(screen.getByRole("heading", { name: "Request an appointment" }))
      .toBeInTheDocument();
    const scheduledAt = new Date(
      Date.now() + 60 * 60 * 1000 - new Date().getTimezoneOffset() * 60_000,
    )
      .toISOString()
      .slice(0, 16);
    fireEvent.change(screen.getByLabelText("Preferred date and time"), {
      target: { value: scheduledAt },
    });
    const submitButton = screen.getByRole("button", { name: "Submit request" });
    expect(submitButton).toBeEnabled();
    fireEvent.submit(screen.getByLabelText("Preferred date and time").closest("form"));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Appointment request appointment-1 submitted",
    );
    expect(api.post).toHaveBeenCalledWith(
      "/appointments",
      expect.objectContaining({ doctorId: "64c000000000000000000001" }),
      { token: "test-token" },
    );
  });
});
