// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AmbulanceTab from "./AmbulanceTab.jsx";
import { api } from "../../api/client.js";

vi.mock("../../api/client.js", () => ({
  API_BASE_URL: "http://localhost:5000/api",
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const vehicle = (overrides) => ({
  _id: "v1",
  vehicleNumber: "UP53AB1234",
  type: "bls",
  status: "pending",
  equipment: ["oxygen"],
  driver: { name: "Raju Yadav", mobile: "9876500001", licenseNumber: "UP5320190012345" },
  documents: [{ _id: "d1", kind: "rc" }],
  missingDocuments: [],
  providerProfile: { providerName: "Jeevan Rakshak", isApproved: true },
  ...overrides,
});

describe("admin ambulance tab", () => {
  afterEach(cleanup);
  beforeEach(() => vi.clearAllMocks());

  it("approves an ambulance only when every document is uploaded", async () => {
    api.get.mockResolvedValue({
      vehicles: [vehicle(), vehicle({ _id: "v2", vehicleNumber: "UP53CD5678", missingDocuments: ["police_verification"] })],
    });
    api.patch.mockResolvedValue({ message: "Ambulance approved." });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<AmbulanceTab token="admin-token" />);

    const complete = (await screen.findByText("UP53AB1234")).closest("li");
    const incomplete = screen.getByText("UP53CD5678").closest("li");
    expect(within(incomplete).getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(within(incomplete).getByText("Missing: Driver's police verification")).toBeInTheDocument();

    fireEvent.click(within(complete).getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Ambulance approved.")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/admin/ambulance/vehicles/v1/review", { status: "approved", note: "" }, { token: "admin-token" });
  });

  it("puts trips with an open safety alert first and lets the admin mark them handled", async () => {
    api.get.mockImplementation((path) => Promise.resolve(path.startsWith("/admin/ambulance/bookings")
      ? {
        bookings: [{
          _id: "b1", patientName: "Ravi Kumar", status: "on_trip", contactMobile: "9333300001", createdAt: new Date().toISOString(),
          crew: { vehicleNumber: "UP53CD5678", driverName: "Kamal", driverMobile: "9876500003" }, fare: { estimate: 620 }, openAlerts: 1,
          safetyAlerts: [{ at: new Date().toISOString(), byRole: "family", message: "Going the wrong way" }],
        }],
      }
      : { vehicles: [] }));
    api.patch.mockResolvedValue({ message: "Safety alerts marked as handled." });
    render(<AmbulanceTab token="admin-token" />);

    fireEvent.click(screen.getByRole("button", { name: "Trips & safety" }));
    expect(await screen.findByText(/Going the wrong way/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark handled" }));
    expect(await screen.findByText("Safety alerts marked as handled.")).toBeInTheDocument();
  });
});
