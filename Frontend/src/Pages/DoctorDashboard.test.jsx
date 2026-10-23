// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DoctorDashboard from "./DoctorDashboard.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() },
}));

const request = {
  _id: "appointment-1",
  status: "requested",
  scheduledAt: new Date(Date.now() + 86_400_000).toISOString(),
  consultationMode: "online",
  patientNote: "Fever for 3 days",
  patient: { fullName: "Asha Patient", mobile: "9876500001" },
};

describe("doctor dashboard", () => {
  let appointments;

  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    appointments = [request];
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "doctor-token", user: { role: "doctor", fullName: "Dr. Test" } }));
    api.get.mockImplementation((path) => Promise.resolve(
      path === "/doctor/appointments" ? { appointments }
        : path === "/doctor/availability" ? { isListed: true, availability: { slotMinutes: 20, weekly: [{ day: 1, start: "10:00", end: "13:00" }] } }
          : { user: { role: "doctor", fullName: "Dr. Test" } },
    ));
  });

  const renderDashboard = () =>
    render(
      <AppProviders>
        <MemoryRouter>
          <DoctorDashboard />
        </MemoryRouter>
      </AppProviders>,
    );

  it("confirms a new appointment request", async () => {
    api.patch.mockImplementation(() => {
      appointments = [{ ...request, status: "confirmed" }];
      return Promise.resolve({});
    });
    renderDashboard();

    expect(await screen.findByText("Asha Patient")).toBeInTheDocument();
    expect(screen.getByText("“Fever for 3 days”")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByRole("tab", { name: "Upcoming (1)" })).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/doctor/appointments/appointment-1/confirm", undefined, { token: "doctor-token" });
  });

  it("saves weekly consulting hours", async () => {
    api.put.mockImplementation((_path, body) => Promise.resolve({ availability: body }));
    renderDashboard();

    fireEvent.click(await screen.findByRole("tab", { name: "Consulting hours" }));
    expect(await screen.findByLabelText("Monday range 1 start")).toHaveValue("10:00");
    const saturday = screen.getByText("Saturday").closest("li");
    fireEvent.click(within(saturday).getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Save hours" }));

    expect(await screen.findByText(/Consulting hours saved/)).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith(
      "/doctor/availability",
      {
        slotMinutes: 20,
        weekly: [
          { day: 1, start: "10:00", end: "13:00" },
          { day: 6, start: "10:00", end: "13:00" },
        ],
      },
      { token: "doctor-token" },
    );
  });
});
