// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminPanel from "./AdminPanel.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
// The real picker needs Leaflet; this stand-in drops a pin with one click.
vi.mock("../components/map/PinPicker", () => ({
  default: ({ onChange }) => (
    <button type="button" onClick={() => onChange({ latitude: 26.765, longitude: 83.37 })}>Drop pin</button>
  ),
}));

const pendingStore = {
  _id: "store-1",
  storeName: "New Care Pharmacy",
  storeAddress: "Civil Lines",
  city: "Gorakhpur",
  state: "UP",
  pincode: "273001",
  drugLicenseNumber: "DL-NEW",
  isListed: false,
  createdAt: "2026-10-23T10:00:00.000Z",
  user: { fullName: "Owner", email: "owner@example.com", mobile: "9876522222" },
  pharmacy: null,
};

const signIn = (role) =>
  localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "admin-token", user: { _id: "admin-1", role, fullName: "Admin" } }));

const renderPanel = () =>
  render(
    <AppProviders>
      <MemoryRouter>
        <AdminPanel />
      </MemoryRouter>
    </AppProviders>,
  );

describe("admin panel", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("keeps non-admins out", () => {
    signIn("patient");
    api.get.mockResolvedValue({ user: { role: "patient" } });
    renderPanel();
    expect(screen.getByRole("heading", { name: "Admins only" })).toBeInTheDocument();
  });

  it("shows pending work and approves a store at the chosen pin", async () => {
    signIn("admin");
    let approved = false;
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "admin-1", role: "admin", fullName: "Admin" } });
      if (path === "/admin/overview") {
        return Promise.resolve({ users: {}, orders: {}, ordersToday: 2, pending: { stores: 1, doctors: 0, riders: 0 }, activeServiceAreas: 2 });
      }
      if (path.startsWith("/admin/stores")) {
        return Promise.resolve({ stores: approved ? [] : [pendingStore] });
      }
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    api.post.mockImplementation(() => {
      approved = true;
      return Promise.resolve({ message: "Store approved in Gorakhpur." });
    });
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: /Medical stores\s*1/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Verify & approve" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Approve store" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Drop pin" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve store" }));

    expect(await screen.findByText("Store approved in Gorakhpur.")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      "/admin/stores/store-1/approve",
      { latitude: 26.765, longitude: 83.37, address: "Civil Lines, Gorakhpur" },
      { token: "admin-token" },
    );
  });
});
