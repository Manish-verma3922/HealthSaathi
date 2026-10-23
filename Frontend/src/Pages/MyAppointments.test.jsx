// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MyAppointments from "./MyAppointments.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const patient = { role: "patient", fullName: "Test Patient" };
const appointment = {
  _id: "appointment-1",
  scheduledAt: "2026-11-01T10:30:00.000Z",
  consultationMode: "in_person",
  status: "requested",
  doctor: { name: "Dr. Rahul Sharma", specialization: "Cardiologist", consultationFee: 800 },
};

describe("my appointments", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.get.mockImplementation((path) =>
      Promise.resolve(path === "/auth/me" ? { user: patient } : { appointments: [appointment] }),
    );
    api.patch.mockResolvedValue({ appointment: { ...appointment, status: "cancelled" } });
  });

  it("lists and cancels the patient's appointment requests", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: patient }));
    render(
      <AppProviders>
        <MemoryRouter>
          <MyAppointments />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText("Dr. Rahul Sharma")).toBeInTheDocument();
    expect(screen.getByText("Cardiologist · Fee ₹800")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("cancelled")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/appointments/appointment-1/cancel", undefined, { token: "test-token" });
  });
});
