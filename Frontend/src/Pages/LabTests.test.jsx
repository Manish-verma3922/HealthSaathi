// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LabTests from "./LabTests.jsx";
import LabTestDetails from "./LabTestDetails.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

const cbc = {
  _id: "t1", slug: "cbc", name: "Complete Blood Count (CBC)", aliases: ["Hemogram"], category: "blood", sampleType: "blood",
  fastingRequired: false, fastingHours: 0, reportTimeHours: 12, isPackage: false, includes: [], fromPrice: 250, labCount: 2,
  description: "Counts red cells, white cells and platelets.",
};
const fullBody = {
  _id: "t2", slug: "full-body-checkup", name: "Full Body Checkup", category: "blood", sampleType: "blood",
  fastingRequired: true, fastingHours: 12, reportTimeHours: 36, isPackage: true,
  includes: [{ _id: "t1", name: "Complete Blood Count (CBC)", slug: "cbc" }], fromPrice: null, labCount: 0,
  preparation: "Fast for 10–12 hours. Water is allowed.",
};

const renderAt = (path) =>
  render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/lab-tests" element={<LabTests />} />
          <Route path="/lab-tests/:testId" element={<LabTestDetails />} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );

describe("lab tests", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("lists tests with prices and filters by type, category and search", async () => {
    api.get.mockImplementation((path) => {
      if (path === "/lab-tests/categories") return Promise.resolve({ categories: [{ id: "blood", count: 2 }, { id: "thyroid", count: 1 }] });
      if (path.startsWith("/lab-tests?")) {
        const query = new URLSearchParams(path.split("?")[1]);
        const tests = query.get("type") === "package" ? [fullBody] : [fullBody, cbc];
        return Promise.resolve({ available: true, count: tests.length, tests });
      }
      return Promise.resolve({});
    });
    renderAt("/lab-tests");

    const cards = await screen.findByRole("region", { name: "Lab tests" });
    const cbcCard = within(cards).getByRole("link", { name: /Complete Blood Count/ });
    expect(cbcCard).toHaveAttribute("href", "/lab-tests/cbc");
    expect(within(cbcCard).getByText("₹250")).toBeInTheDocument();
    expect(within(cbcCard).getByText("No fasting")).toBeInTheDocument();
    const packageCard = within(cards).getByRole("link", { name: /Full Body Checkup/ });
    expect(within(packageCard).getByText("Fasting 12 hrs")).toBeInTheDocument();
    expect(within(packageCard).getByText("No lab near you offers this yet")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Packages" }));
    expect(await screen.findByText("1 test")).toBeInTheDocument();
    expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("type=package"), expect.anything());

    fireEvent.click(await screen.findByRole("button", { name: "Thyroid" }));
    expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("category=thyroid"), expect.anything());

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "sugar" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining("search=sugar"), expect.anything());
  });

  it("shows test details and compares lab prices", async () => {
    api.get.mockImplementation((path) => {
      if (path.startsWith("/lab-tests/full-body-checkup")) {
        return Promise.resolve({
          test: fullBody,
          available: true,
          serviceArea: { name: "Gorakhpur" },
          labs: [
            {
              offeringId: "o1", price: 1499, mrp: 2500, reportTimeHours: 36, homeCollection: true, distance: 1.2,
              lab: { _id: "l1", labName: "Sahi Diagnostics", labAddress: "Golghar", city: "Gorakhpur", isNabl: true },
            },
            {
              offeringId: "o2", price: 1799, mrp: null, reportTimeHours: 48, homeCollection: false, distance: null,
              lab: { _id: "l2", labName: "City Path Lab", labAddress: "Civil Lines", city: "Gorakhpur", isNabl: false },
            },
          ],
        });
      }
      return Promise.resolve({});
    });
    renderAt("/lab-tests/full-body-checkup");

    expect(await screen.findByRole("heading", { name: "Full Body Checkup" })).toBeInTheDocument();
    expect(screen.getByText("Required · 12 hours")).toBeInTheDocument();
    expect(screen.getByText("Fast for 10–12 hours. Water is allowed.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Complete Blood Count/ })).toHaveAttribute("href", "/lab-tests/cbc");

    const compare = screen.getByRole("region", { name: "Compare labs" });
    const [first, second] = within(compare).getAllByRole("listitem");
    expect(within(first).getByText("Sahi Diagnostics")).toBeInTheDocument();
    expect(within(first).getByText("NABL")).toBeInTheDocument();
    expect(within(first).getByText("₹2,500")).toBeInTheDocument();
    expect(within(first).getByText("Home collection")).toBeInTheDocument();
    expect(within(second).getByText("Lab visit only")).toBeInTheDocument();
    expect(screen.getByText("Verified labs in Gorakhpur")).toBeInTheDocument();
  });

  it("explains when tests are not available at the chosen location", async () => {
    api.get.mockImplementation((path) => {
      if (path.startsWith("/lab-tests?")) return Promise.resolve({ available: false, count: 0, tests: [], serviceAreas: [] });
      return Promise.resolve({ categories: [] });
    });
    renderAt("/lab-tests");
    expect(await screen.findByText("We are not available at your location yet")).toBeInTheDocument();
  });
});
