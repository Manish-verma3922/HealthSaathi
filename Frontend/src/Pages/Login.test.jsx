// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Login from "./Login.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

afterEach(cleanup);

describe("login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockRejectedValue(
      new Error("The supplied credentials are not valid."),
    );
  });

  it("shows an API authentication error without storing a session", async () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.change(screen.getByLabelText("Email or Mobile Number"), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "not-a-real-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Login to Health Saathi" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "The supplied credentials are not valid.",
    );
    expect(api.post).toHaveBeenCalledWith("/auth/login", {
      email: "person@example.com",
      password: "not-a-real-password",
    });
  });

  it("explains that password reset is not available", () => {
    render(
      <AppProviders>
        <MemoryRouter>
          <Login />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Forgot Password?" }));

    expect(screen.getByRole("status")).toHaveTextContent(
      "Password reset by email is not available yet",
    );
  });
});
