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

// The picker opens on today; the fixture offers 10:00 and 10:20 IST, the second already booked.
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const slotStarts = [`${today}T04:30:00.000Z`, `${today}T04:50:00.000Z`];

describe("doctor directory", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    setupApiFixtures(api);
    api.post.mockResolvedValue({
      appointment: { _id: "appointment-1", scheduledAt: slotStarts[0] },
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
    const submitButton = screen.getByRole("button", { name: "Submit request" });
    expect(submitButton).toBeDisabled();
    fireEvent.click(await screen.findByRole("button", { name: "10:00 am" }));
    expect(screen.getByRole("button", { name: "10:20 am" })).toBeDisabled();
    expect(submitButton).toBeEnabled();
    fireEvent.click(screen.getByText("Online call"));
    fireEvent.click(submitButton);

    expect(await screen.findByText(/Appointment requested with Dr. Asha Verma/)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      "/appointments",
      expect.objectContaining({
        doctorId: "64c000000000000000000001",
        scheduledAt: slotStarts[0],
        consultationMode: "online",
      }),
      { token: "test-token" },
    );
  });
});
