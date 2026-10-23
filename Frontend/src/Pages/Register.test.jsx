// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Register from "./Register.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

describe("registration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.post.mockRejectedValue(new Error("Registration details were rejected."));
  });

  it("rejects mismatched passwords and reports API registration failures", async () => {
    const { container } = render(
      <AppProviders>
        <MemoryRouter>
          <Register />
        </MemoryRouter>
      </AppProviders>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Patient/ }));
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "first-password" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "different-password" },
    });
    fireEvent.submit(container.querySelector("form"));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Passwords do not match",
    );

    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "first-password" },
    });
    fireEvent.submit(container.querySelector("form"));
    expect(screen.getByRole("alert")).toHaveTextContent("Please accept the Terms of Service");

    fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the Terms of Service/ }));
    fireEvent.submit(container.querySelector("form"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Registration details were rejected.",
    );
  });
});
