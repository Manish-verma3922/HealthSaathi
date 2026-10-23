// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NotificationBell from "./NotificationBell.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const newOrder = {
  _id: "n1",
  type: "order.new",
  title: "New order #ABC123 · ₹70",
  body: "1 item. Accept or reject it from Store Orders.",
  link: "/store/orders",
  createdAt: new Date().toISOString(),
};

describe("notification bell", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    localStorage.setItem("healthSaathiAuth", JSON.stringify({ token: "store-token", user: { role: "medical_store", fullName: "Owner" } }));
    api.get.mockImplementation((path) => Promise.resolve(
      path === "/notifications" ? { unreadCount: 1, notifications: [newOrder] } : { user: { role: "medical_store", fullName: "Owner" } },
    ));
    api.patch.mockResolvedValue({});
  });

  it("shows unread notifications and opens the linked page", async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <NotificationBell />
          <Routes>
            <Route path="/store/orders" element={<p>Store orders page</p>} />
            <Route path="*" element={null} />
          </Routes>
        </MemoryRouter>
      </AppProviders>,
    );

    const bell = await screen.findByRole("button", { name: "Notifications, 1 unread" });
    fireEvent.click(bell);
    fireEvent.click(screen.getByText("New order #ABC123 · ₹70"));

    expect(await screen.findByText("Store orders page")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/notifications/n1/read", undefined, { token: "store-token" });
  });
});
