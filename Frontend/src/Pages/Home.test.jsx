// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomeHero from "../components/home/HomeHero";
import MedicineCategories from "../components/home/MedicineCategories";
import NearbyPharmacies from "../components/home/NearbyPharmacies";
import PatientStories from "../components/home/PatientStories";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";
import { setupApiFixtures } from "../test/apiFixtures.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));
// Leaflet needs a real browser layout engine, so the map is replaced in jsdom.
vi.mock("../components/map/LazyMapView", () => ({ default: () => <div data-testid="map" /> }));

const renderNearbyAt = (place) => {
  localStorage.setItem("userLocation", JSON.stringify(place));
  render(
    <AppProviders>
      <MemoryRouter>
        <NearbyPharmacies />
      </MemoryRouter>
    </AppProviders>,
  );
};

const CurrentLocation = () => {
  const location = useLocation();
  return <output>{`${location.pathname}${location.search}`}</output>;
};

afterEach(cleanup);

describe("home discovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    setupApiFixtures(api);
  });

  it("routes medicine searches to the catalogue with the query", () => {
    render(
      <MemoryRouter>
        <HomeHero />
        <Routes>
          <Route path="*" element={<CurrentLocation />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByRole("searchbox", { name: "Search medicines" }), {
      target: { value: "paracetamol" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));

    expect(screen.getByText("/medicines?search=paracetamol")).toBeInTheDocument();
  });

  it("links medicine categories to the matching catalogue filter", () => {
    render(
      <MemoryRouter>
        <MedicineCategories />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: /Cold & Fever/ }),
    ).toHaveAttribute("href", "/medicines?category=Cold%20%26%20Fever");
  });

  it("lets visitors move through the hero slides", () => {
    render(
      <MemoryRouter>
        <HomeHero />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "Find care that fits your everyday." }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next hero slide" }));

    expect(
      screen.getByRole("heading", { name: "The right care starts with a search." }),
    ).toBeInTheDocument();
  });

  it("asks for a location before listing pharmacies", () => {
    localStorage.removeItem("userLocation");
    render(
      <AppProviders>
        <MemoryRouter>
          <NearbyPharmacies />
        </MemoryRouter>
      </AppProviders>,
    );
    expect(screen.getByRole("heading", { name: "Where should we deliver?" })).toBeInTheDocument();
  });

  it("lists nearby pharmacies with a map inside a service area", async () => {
    renderNearbyAt({ latitude: 26.77, longitude: 83.38, address: "Golghar, Gorakhpur 273001" });

    expect(await screen.findByText("Charbagh Wellness Pharmacy")).toBeInTheDocument();
    expect(screen.getByText("Nearest")).toBeInTheDocument();
    expect(screen.getByTestId("map")).toBeInTheDocument();
  });

  it("says the service is unavailable outside every service area", async () => {
    renderNearbyAt({ latitude: 28.61, longitude: 77.2, address: "Connaught Place, New Delhi" });

    expect(
      await screen.findByRole("heading", { name: "We are not available at your location yet" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Gorakhpur, Lucknow/)).toBeInTheDocument();
    expect(screen.queryByText("Charbagh Wellness Pharmacy")).not.toBeInTheDocument();
  });

  it("keeps illustrative stories clearly marked instead of presenting them as real reviews", () => {
    render(
      <MemoryRouter>
        <PatientStories />
      </MemoryRouter>,
    );

    expect(screen.getByText(/not real patient reviews/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next sample story" }));
    expect(
      screen.getByText(/medicine and delivery options are explained clearly/i),
    ).toBeInTheDocument();
  });
});
