// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import PageNavigation from "./PageNavigation";

describe("PageNavigation", () => {
  it("offers a safe home fallback and a direct home link", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <PageNavigation />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("button", { name: "Back to home" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Health Saathi home" }),
    ).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
