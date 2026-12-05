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

const signIn = (role, extra = {}) =>
  localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "admin-token", user: { _id: "admin-1", role, fullName: "Admin", ...extra } }));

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
    fireEvent.click(await within(dialog).findByRole("button", { name: "Drop pin" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve store" }));

    expect(await screen.findByText("Store approved in Gorakhpur.")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      "/admin/stores/store-1/approve",
      { latitude: 26.765, longitude: 83.37, address: "Civil Lines, Gorakhpur" },
      { token: "admin-token" },
    );
  });

  it("verifies a diagnostic lab and pins it on the map", async () => {
    signIn("admin");
    const pendingLab = {
      _id: "lab-1",
      labName: "Sahi Diagnostics",
      labLicenseNumber: "UP-LAB-0001",
      nablNumber: "MC-1234",
      pathologistName: "Dr. Anil Gupta",
      labAddress: "Near Golghar Chauraha",
      city: "Gorakhpur",
      state: "UP",
      pincode: "273001",
      isListed: false,
      createdAt: "2026-10-30T10:00:00.000Z",
      user: { fullName: "Sunita", email: "lab@example.com", mobile: "9222200001" },
    };
    let approved = false;
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "admin-1", role: "admin", fullName: "Admin" } });
      if (path === "/admin/overview") {
        return Promise.resolve({ users: {}, orders: {}, ordersToday: 0, pending: { stores: 0, doctors: 0, riders: 0, labs: 1 }, activeServiceAreas: 1 });
      }
      if (path.startsWith("/admin/labs")) return Promise.resolve({ labs: approved ? [] : [pendingLab] });
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    api.post.mockImplementation(() => {
      approved = true;
      return Promise.resolve({ message: "Lab approved in Gorakhpur." });
    });
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: /Diagnostic labs\s*1/ }));
    expect(await screen.findByText("Pathologist: Dr. Anil Gupta")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Verify & approve" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Approve lab" })).toBeDisabled();
    fireEvent.click(await within(dialog).findByRole("button", { name: "Drop pin" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve lab" }));

    expect(await screen.findByText("Lab approved in Gorakhpur.")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      "/admin/labs/lab-1/approve",
      { latitude: 26.765, longitude: 83.37, labAddress: "Near Golghar Chauraha" },
      { token: "admin-token" },
    );
  });

  it("imports common lab tests and adds a package", async () => {
    signIn("admin");
    let tests = [];
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "admin-1", role: "admin", fullName: "Admin" } });
      if (path === "/admin/overview") {
        return Promise.resolve({ users: {}, orders: {}, ordersToday: 0, pending: { stores: 0, doctors: 0, riders: 0, labs: 0 }, activeServiceAreas: 1 });
      }
      if (path === "/admin/lab-tests") {
        return Promise.resolve({ tests, categories: ["blood", "thyroid"], sampleTypes: ["blood", "urine"] });
      }
      return Promise.reject(new Error(`Unexpected ${path}`));
    });
    api.post.mockImplementation((path) => {
      if (path === "/admin/lab-tests/import-starter") {
        tests = [
          { _id: "t1", name: "Complete Blood Count (CBC)", category: "blood", isPackage: false, isActive: true, reportTimeHours: 12, includes: [] },
          { _id: "t2", name: "TSH", category: "thyroid", isPackage: false, isActive: true, reportTimeHours: 24, includes: [] },
        ];
        return Promise.resolve({ message: "Added 2 tests and packages." });
      }
      return Promise.resolve({ message: "Basic Package added to the catalogue." });
    });
    renderPanel();

    fireEvent.click(await screen.findByRole("tab", { name: "Lab tests" }));
    expect(await screen.findByText(/No tests yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Import common tests" }));
    expect(await screen.findByText("Added 2 tests and packages.")).toBeInTheDocument();
    expect(await screen.findByText("Complete Blood Count (CBC)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add test" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Name"), { target: { value: "Basic Package" } });
    fireEvent.click(within(dialog).getByLabelText("Fasting required"));
    fireEvent.change(within(dialog).getByLabelText("Fasting hours"), { target: { value: "10" } });
    fireEvent.click(within(dialog).getByLabelText("This is a package of several tests"));
    fireEvent.click(within(dialog).getByLabelText("Complete Blood Count (CBC)"));
    fireEvent.click(within(dialog).getByLabelText("TSH"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add to catalogue" }));

    expect(await screen.findByText("Basic Package added to the catalogue.")).toBeInTheDocument();
    expect(api.post).toHaveBeenLastCalledWith(
      "/admin/lab-tests",
      expect.objectContaining({ name: "Basic Package", fastingRequired: true, fastingHours: 10, isPackage: true, includes: ["t1", "t2"] }),
      { token: "admin-token" },
    );
  });

  it("reloads the users list when a role filter or search is chosen", async () => {
    signIn("admin");
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: { _id: "admin-1", role: "admin", fullName: "Admin" } });
      if (path.startsWith("/admin/users")) {
        const lab = path.includes("role=lab_partner");
        return Promise.resolve({ count: 1, users: [{ _id: lab ? "u2" : "u1", fullName: lab ? "Lab Person" : "Patient Person", role: lab ? "lab_partner" : "patient", isActive: true }] });
      }
      return new Promise(() => {});
    });
    renderPanel();

    fireEvent.click(await screen.findByRole("tab", { name: "Users" }));
    expect(await screen.findByText("Patient Person")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lab" }));
    expect(await screen.findByText("Lab Person")).toBeInTheDocument();
    expect(screen.queryByText("Patient Person")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search users"), { target: { value: "ankit" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await vi.waitFor(() => expect(api.get).toHaveBeenCalledWith("/admin/users?role=lab_partner&search=ankit", expect.anything()));
  });

  it("hides the Admins tab from admins who are not the owner", async () => {
    signIn("admin");
    api.get.mockImplementation((path) => (path === "/auth/me"
      ? Promise.resolve({ user: { _id: "admin-1", role: "admin", fullName: "Admin" } })
      : new Promise(() => {})));
    renderPanel();
    expect(await screen.findByRole("tab", { name: "Overview" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Admins" })).not.toBeInTheDocument();
  });

  it("lets the owner create an admin with their code and shows the new code once", async () => {
    const owner = { _id: "admin-1", role: "admin", fullName: "Owner", isOwner: true };
    signIn("admin", { isOwner: true });
    api.get.mockImplementation((path) => {
      if (path === "/auth/me") return Promise.resolve({ user: owner });
      if (path === "/admin/admins") return Promise.resolve({ admins: [{ ...owner, email: "owner@example.com", mobile: "9000000000", isActive: true }] });
      return new Promise(() => {});
    });
    api.post.mockResolvedValue({ message: "Admin created.", admin: { fullName: "Second Admin" }, accessCode: "HSA-ABCD-EFGH-JKMN" });
    renderPanel();

    fireEvent.click(await screen.findByRole("tab", { name: "Admins" }));
    fireEvent.change(screen.getByLabelText(/Your owner access code/), { target: { value: "HSA-OWNR-CODE-7777" } });
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Second Admin" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "second@example.com" } });
    fireEvent.change(screen.getByLabelText("Mobile"), { target: { value: "9000006666" } });
    fireEvent.change(screen.getByLabelText("Password (min 8)"), { target: { value: "second-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve & create admin" }));

    expect(await screen.findByText("HSA-ABCD-EFGH-JKMN")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      "/admin/admins",
      { fullName: "Second Admin", email: "second@example.com", mobile: "9000006666", password: "second-password", ownerCode: "HSA-OWNR-CODE-7777" },
      { token: "admin-token" },
    );
  });
});
