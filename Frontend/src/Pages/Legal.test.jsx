// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Privacy from "./Privacy.jsx";
import Terms from "./Terms.jsx";
import AppProviders from "../test/AppProviders.jsx";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(() => Promise.resolve({})), post: vi.fn(), patch: vi.fn() },
}));

const renderPage = (page) =>
  render(
    <AppProviders>
      <MemoryRouter>{page}</MemoryRouter>
    </AppProviders>,
  );

describe("legal pages", () => {
  afterEach(cleanup);

  it("marks the privacy policy as a draft until business details are filled in", () => {
    renderPage(<Privacy />);
    expect(screen.getByRole("heading", { name: "Privacy Policy" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Draft");
    expect(screen.getAllByText("[Name – to be added]").length).toBeGreaterThan(0);
    expect(screen.getByText(/Digital Personal Data Protection Act, 2023/)).toBeInTheDocument();
  });

  it("warns that the service is not for emergencies", () => {
    renderPage(<Terms />);
    expect(screen.getByRole("heading", { name: "Terms of Service" })).toBeInTheDocument();
    expect(screen.getByText(/not for emergencies/)).toHaveTextContent("112 or 108");
  });
});
