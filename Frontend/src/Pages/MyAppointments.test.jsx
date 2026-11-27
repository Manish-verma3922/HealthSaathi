// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MyAppointments from "./MyAppointments.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";
import { resumeAppointmentPayment } from "../utils/razorpayCheckout.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock("../utils/razorpayCheckout.js", () => ({ resumeAppointmentPayment: vi.fn() }));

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
    expect(screen.getByText("Cardiologist")).toBeInTheDocument();
    expect(screen.getByText("Fee ₹800 · pay at the clinic")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("cancelled")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/appointments/appointment-1/cancel", undefined, { token: "test-token" });
  });

  it("lets the patient pay a pending consultation fee", async () => {
    const pending = { ...appointment, consultationMode: "online", status: "payment_pending", paymentMethod: "online", paymentStatus: "unpaid", fee: 800 };
    api.get.mockImplementation((path) =>
      Promise.resolve(path === "/auth/me" ? { user: patient } : { appointments: [pending] }),
    );
    resumeAppointmentPayment.mockResolvedValue({
      appointment: { ...pending, status: "requested", paymentStatus: "paid" },
      message: "Payment received. Your request has been sent to the doctor.",
    });
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: patient }));
    render(
      <AppProviders>
        <MemoryRouter>
          <MyAppointments />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText("Pay ₹800 to send this request to the doctor")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pay ₹800" }));

    expect(await screen.findByText("Payment received. Your request has been sent to the doctor.")).toBeInTheDocument();
    expect(screen.getByText("Paid ₹800 online")).toBeInTheDocument();
    expect(resumeAppointmentPayment).toHaveBeenCalledWith({ appointmentId: "appointment-1", token: "test-token" });
  });

  it("shows the doctor's prescription with download and order options", async () => {
    const completed = {
      ...appointment,
      status: "completed",
      doctorNote: "Rest well",
      ePrescription: {
        issuedAt: "2026-11-01T11:00:00.000Z",
        diagnosis: "Viral fever",
        file: "rx-file-1",
        items: [{ name: "Paracetamol 650", dosage: "1 tablet", frequency: "1-0-1", durationDays: 3, instructions: "After food" }],
      },
    };
    api.get.mockImplementation((path) =>
      Promise.resolve(path === "/auth/me" ? { user: patient } : { appointments: [completed] }),
    );
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: patient }));
    render(
      <AppProviders>
        <MemoryRouter>
          <MyAppointments />
        </MemoryRouter>
      </AppProviders>,
    );

    expect(await screen.findByText("1. Paracetamol 650")).toBeInTheDocument();
    expect(screen.getByText("1 tablet · 1-0-1 · 3 days · After food")).toBeInTheDocument();
    expect(screen.getByText(/Viral fever/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Order these medicines" })).toHaveAttribute("href", "/prescriptions/appointment-1/order");
  });
});
