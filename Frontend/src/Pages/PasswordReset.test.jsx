// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ForgotPassword from "./ForgotPassword.jsx";
import ResetPassword from "./ResetPassword.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

const token = "a".repeat(64);
const renderAt = (element, path) =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
    </AppProviders>,
  );

describe("password reset", () => {
  afterEach(cleanup);
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("requests a reset link", async () => {
    api.post.mockResolvedValue({ message: "If an account exists for this email, a reset link has been sent." });
    renderAt(<ForgotPassword />, "/forgot-password");

    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "me@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/auth/forgot-password", { email: "me@example.com" });
  });

  it("sets a new password with the emailed token", async () => {
    api.post.mockResolvedValue({ message: "Password updated." });
    renderAt(<ResetPassword />, `/reset-password?token=${token}`);

    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "new-password" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "different" } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Passwords do not match.");
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "new-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByRole("heading", { name: "Password updated" })).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/auth/reset-password", { token, password: "new-password" });
  });

  it("explains an expired link", async () => {
    api.post.mockRejectedValue(new Error("This reset link has expired or was already used. Please request a new one."));
    renderAt(<ResetPassword />, `/reset-password?token=${token}`);
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "new-password" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "new-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
  });
});
