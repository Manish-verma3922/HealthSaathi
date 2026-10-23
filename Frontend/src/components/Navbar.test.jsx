// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Navbar from "./Navbar";
import AppProviders from "../test/AppProviders.jsx";

describe("Navbar navigation", () => {
  it("marks the current page and navigates back to Home from the mobile menu", () => {
    render(
      <AppProviders>
        <MemoryRouter initialEntries={["/doctors"]}>
          <Navbar />
          <Routes>
            <Route path="/" element={<p>Home route</p>} />
            <Route path="/doctors" element={<p>Doctors route</p>} />
          </Routes>
        </MemoryRouter>
      </AppProviders>,
    );

    expect(screen.getByRole("link", { name: "Doctors" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    fireEvent.click(screen.getByRole("button", { name: "Toggle menu" }));
    expect(screen.getAllByRole("link", { name: "Doctors" })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("link", { name: "Home" }).at(-1));

    expect(screen.getByText("Home route")).toBeInTheDocument();
  });
});
