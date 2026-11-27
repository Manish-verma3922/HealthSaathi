// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Consultation from "./Consultation.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  API_BASE_URL: "http://api.test",
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const patient = { _id: "patient-1", role: "patient", fullName: "Asha" };
const room = {
  consultation: {
    appointmentId: "appt-1",
    status: "confirmed",
    scheduledAt: "2026-11-01T10:30:00.000Z",
    consultationMode: "online",
    patientNote: "Fever for two days",
    myRole: "patient",
    other: { name: "Dr. Rahul Sharma", subtitle: "Physician", profileImage: "" },
    canChat: true,
    canCall: true,
    closedMessage: "",
  },
  call: null,
  iceServers: [],
};
const doctorMessage = { _id: "6a0000000000000000000001", senderRole: "doctor", kind: "text", text: "Hello Asha, kaise ho?", createdAt: "2026-10-25T09:00:00.000Z" };
const callLog = { _id: "6a0000000000000000000002", senderRole: "doctor", kind: "call", text: "Missed video call", createdAt: "2026-10-25T09:01:00.000Z" };

const renderRoom = () =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={["/consultation/appt-1"]}>
        <Routes>
          <Route path="/consultation/:appointmentId" element={<Consultation />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );

describe("consultation room", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "test-token", user: patient }));
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: patient });
      if (path === "/consultations/appt-1") return Promise.resolve(room);
      if (path.startsWith("/consultations/appt-1/messages")) {
        return Promise.resolve({ messages: path.includes("after") ? [] : [doctorMessage, callLog], lastReadByOther: null, call: null });
      }
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
  });

  it("shows the chat with call buttons and sends a message", async () => {
    api.post.mockResolvedValue({
      message: { _id: "6a0000000000000000000003", senderRole: "patient", kind: "text", text: "Thik hoon doctor", createdAt: "2026-10-25T09:02:00.000Z" },
    });
    renderRoom();

    expect(await screen.findByText("Hello Asha, kaise ho?")).toBeInTheDocument();
    expect(screen.getByText("Dr. Rahul Sharma")).toBeInTheDocument();
    expect(screen.getByText(/Missed video call/)).toBeInTheDocument();
    expect(screen.getByText(/Fever for two days/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Video call" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Voice call" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Attach photo or document" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Thik hoon doctor" } });
    fireEvent.keyDown(screen.getByLabelText("Message"), { key: "Enter" });

    expect(await screen.findByText("Thik hoon doctor")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/consultations/appt-1/messages", { text: "Thik hoon doctor" }, { token: "test-token" });
    expect(screen.getByLabelText("Message")).toHaveValue("");
  });

  it("closes the composer when the consultation is over", async () => {
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: patient });
      if (path === "/consultations/appt-1") {
        return Promise.resolve({ ...room, consultation: { ...room.consultation, status: "cancelled", canChat: false, canCall: false, closedMessage: "This consultation is closed." } });
      }
      return Promise.resolve({ messages: [], lastReadByOther: null, call: null });
    });
    renderRoom();

    expect(await screen.findByText("This consultation is closed.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Message")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Video call" })).not.toBeInTheDocument();
  });

  it("shows a waiting screen until the doctor accepts an instant request", async () => {
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: patient });
      if (path === "/consultations/appt-1") {
        return Promise.resolve({ ...room, consultation: { ...room.consultation, status: "requested", isInstant: true, canChat: false, canCall: false, requestExpiresAt: new Date(Date.now() + 120_000).toISOString() } });
      }
      return Promise.resolve({ messages: [], lastReadByOther: null, call: null });
    });
    api.patch.mockResolvedValue({});
    renderRoom();

    expect(await screen.findByText("Connecting you to Dr. Rahul Sharma")).toBeInTheDocument();
    expect(screen.getByText(/Waiting for the doctor to accept/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    await vi.waitFor(() => expect(api.patch).toHaveBeenCalledWith("/appointments/appt-1/cancel", undefined, { token: "test-token" }));
  });
});
