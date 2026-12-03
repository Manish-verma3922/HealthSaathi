// @vitest-environment jsdom
// Sessions that renew themselves, the admin email code, account deletion and order complaints.
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppProviders from "../test/AppProviders.jsx";
import AdminLogin from "./AdminLogin.jsx";
import MyOrders from "./MyOrders.jsx";
import AccountSecurity from "../components/account/AccountSecurity.jsx";
import { api } from "../api/client.js";
import { useAuth } from "../context/useAuth.js";

const json = (status, body) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
const patient = { _id: "p1", role: "patient", fullName: "Test Patient" };

const renderAt = (element, path = "/") =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={element} />
          <Route path="/admin" element={<p>Admin panel</p>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );

describe("security features on the website", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it("renews an expired access token with the refresh token and retries the request", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "old-token", refreshToken: "refresh-1", user: patient }));
    const fetchMock = vi.fn((url, options = {}) => {
      const auth = options.headers?.Authorization;
      if (url.endsWith("/auth/refresh")) return json(200, { token: "new-token", refreshToken: "refresh-2", user: patient });
      if (auth === "Bearer old-token") return json(401, { message: "The access token is invalid or expired." });
      if (url.endsWith("/auth/me")) return json(200, { user: patient });
      return json(200, { orders: [] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const Probe = () => {
      const { token } = useAuth();
      return <p>token:{token}</p>;
    };
    renderAt(<Probe />);
    expect(await screen.findByText("token:new-token")).toBeInTheDocument();
    const refreshCalls = fetchMock.mock.calls.filter(([url]) => url.endsWith("/auth/refresh"));
    expect(refreshCalls).toHaveLength(1);
    expect(JSON.parse(refreshCalls[0][1].body)).toEqual({ refreshToken: "refresh-1" });
    expect(JSON.parse(localStorage.getItem("healthSaathiAuth")).refreshToken).toBe("refresh-2");
  });

  it("signs out when the refresh token is no longer valid", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "old-token", refreshToken: "dead", user: patient }));
    vi.stubGlobal("fetch", vi.fn((url) => (url.endsWith("/auth/refresh")
      ? json(401, { message: "Your session has ended. Please sign in again." })
      : json(401, { message: "expired" }))));
    const Probe = () => {
      const { user, authError } = useAuth();
      return <p>{user ? "signed in" : `signed out ${authError}`}</p>;
    };
    renderAt(<Probe />);
    expect(await screen.findByText(/signed out Your session has expired/)).toBeInTheDocument();
    expect(localStorage.getItem("healthSaathiAuth")).toBeNull();
  });

  it("admin sign-in asks for the emailed code before opening the panel", async () => {
    const fetchMock = vi.fn((url, options) => {
      if (url.endsWith("/auth/admin/login")) return json(200, { otpRequired: true, challenge: "challenge-1", message: "We emailed a 6-digit code to ad***@example.com." });
      if (url.endsWith("/auth/admin/login/verify")) {
        const body = JSON.parse(options.body);
        return body.code === "123456"
          ? json(200, { token: "admin-token", refreshToken: "r", user: { _id: "a1", role: "admin", fullName: "Admin" } })
          : json(401, { message: "The code is not correct." });
      }
      return json(200, { user: { _id: "a1", role: "admin", fullName: "Admin" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderAt(<AdminLogin />, "/admin/login");

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "admin-password" } });
    fireEvent.change(screen.getByLabelText("Admin access code"), { target: { value: "HSA-AAAA-BBBB-CCCC" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in to admin panel" }));

    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(screen.getByText(/ad\*\*\*@example.com/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Sign-in code"), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify and sign in" }));
    expect(await screen.findByText("The code is not correct.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sign-in code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify and sign in" }));
    expect(await screen.findByText("Admin panel")).toBeInTheDocument();
  });

  it("deletes the account only after the password and typing DELETE", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "t", refreshToken: "r", user: patient }));
    const fetchMock = vi.fn((url, options = {}) => {
      if (url.endsWith("/auth/me/deletion-check")) return json(200, { canDelete: true, blockers: [] });
      if (url.endsWith("/auth/me") && options.method === "DELETE") return json(200, { message: "Your account has been deleted." });
      return json(200, { user: patient });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderAt(<AccountSecurity />);

    fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    const confirm = await screen.findByRole("button", { name: "Permanently delete" });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Your password"), { target: { value: "secret-pass" } });
    fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    await waitFor(() => expect(localStorage.getItem("healthSaathiAuth")).toBeNull());
    const call = fetchMock.mock.calls.find(([url, options]) => url.endsWith("/auth/me") && options?.method === "DELETE");
    expect(JSON.parse(call[1].body)).toEqual({ password: "secret-pass", confirm: "DELETE" });
  });

  it("shows what is blocking deletion", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "t", refreshToken: "r", user: patient }));
    vi.stubGlobal("fetch", vi.fn((url) => (url.endsWith("/auth/me/deletion-check")
      ? json(200, { canDelete: false, blockers: ["You have a medicine order in progress."] })
      : json(200, { user: patient }))));
    renderAt(<AccountSecurity />);
    fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    expect(await screen.findByText("You have a medicine order in progress.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Permanently delete" })).not.toBeInTheDocument();
  });

  it("patients report a problem with a delivered order", async () => {
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "t", user: patient }));
    const delivered = {
      _id: "order-9", createdAt: new Date().toISOString(), deliveredAt: new Date().toISOString(), status: "delivered",
      pharmacy: { _id: "ph1", name: "Care Pharmacy" }, items: [{ medicine: "m1", name: "Paracetamol", quantity: 1, lineTotal: 35 }],
      subtotal: 35, total: 35, delivery: { mode: "address", address: "House 1" }, paymentMethod: "cod",
    };
    const spy = vi.spyOn(api, "post");
    vi.stubGlobal("fetch", vi.fn((url, options = {}) => {
      if (url.endsWith("/orders/order-9/issue")) {
        return json(201, { issue: { type: "damaged", status: "open", details: JSON.parse(options.body).details } });
      }
      if (url.includes("/reviews")) return json(200, { reviews: [], mine: null });
      if (url.endsWith("/auth/me")) return json(200, { user: patient });
      return json(200, { orders: [delivered] });
    }));
    renderAt(<MyOrders />);

    fireEvent.click(await screen.findByRole("button", { name: /Report a problem/ }));
    fireEvent.change(screen.getByLabelText("Problem type"), { target: { value: "damaged" } });
    fireEvent.change(screen.getByLabelText("Problem details"), { target: { value: "The strip was crushed." } });
    fireEvent.click(screen.getByRole("button", { name: "Send to support" }));
    expect(await screen.findByText(/Problem reported: Damaged or leaking pack/)).toBeInTheDocument();
    expect(spy).toHaveBeenCalledWith("/orders/order-9/issue", { type: "damaged", details: "The strip was crushed." }, { token: "t" });
  });
});
