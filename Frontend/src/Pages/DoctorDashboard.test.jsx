// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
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

  it("rings for an instant request and joins the consultation on accept", async () => {
    const instant = { ...request, _id: "instant-1", isInstant: true, scheduledAt: new Date().toISOString(), requestExpiresAt: new Date(Date.now() + 120_000).toISOString(), patientNote: "Sar dard" };
    api.get.mockImplementation((path) => Promise.resolve(
      path === "/doctor/appointments?status=requested" ? { appointments: [instant] }
        : path === "/doctor/appointments" ? { appointments: [instant] }
          : path === "/doctor/availability" ? { isListed: true, instantAvailable: true, availability: { slotMinutes: 20, weekly: [] } }
            : { user: { role: "doctor", fullName: "Dr. Test" } },
    ));
    api.patch.mockResolvedValue({ appointment: { ...instant, status: "confirmed" } });
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/doctor"]}>
          <Routes>
            <Route path="/doctor" element={<DoctorDashboard />} />
            <Route path="/consultation/:appointmentId" element={<p>Consultation room</p>} />
          </Routes>
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText("Asha Patient wants to consult now")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Available for instant consultation" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("button", { name: "Accept & join" }));

    expect(await screen.findByText("Consultation room")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/doctor/appointments/instant-1/confirm", undefined, { token: "doctor-token" });
  });

  it("writes an e-prescription when completing a consultation", async () => {
    const due = { ...request, status: "confirmed", scheduledAt: new Date(Date.now() - 600_000).toISOString() };
    appointments = [due];
    api.patch.mockImplementation(() => {
      appointments = [{ ...due, status: "completed" }];
      return Promise.resolve({});
    });
    renderDashboard();

    fireEvent.click(await screen.findByRole("tab", { name: "To complete (1)" }));
    fireEvent.click(await screen.findByRole("button", { name: "Write prescription & complete" }));
    fireEvent.change(screen.getByLabelText("Diagnosis (optional)"), { target: { value: "Viral fever" } });
    fireEvent.change(screen.getByLabelText("Medicine name 1"), { target: { value: "Paracetamol 650" } });
    fireEvent.change(screen.getByLabelText("Dosage 1"), { target: { value: "1 tablet" } });
    fireEvent.change(screen.getByLabelText("Frequency 1"), { target: { value: "1-0-1" } });
    fireEvent.change(screen.getByLabelText("Days 1"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Add medicine" }));
    fireEvent.change(screen.getByLabelText("Advice for the patient (optional)"), { target: { value: "Drink fluids" } });
    fireEvent.click(screen.getByRole("button", { name: "Complete & send to patient" }));

    expect(await screen.findByRole("tab", { name: "To complete (0)" })).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/doctor/appointments/appointment-1/complete", {
      note: "Drink fluids",
      prescription: {
        diagnosis: "Viral fever",
        followUpOn: undefined,
        items: [{ name: "Paracetamol 650", dosage: "1 tablet", frequency: "1-0-1", durationDays: 3, instructions: "" }],
      },
    }, { token: "doctor-token" });
  });
});
