// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocationProvider } from "./LocationContext.jsx";
import { useLocation } from "./useLocation.js";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn() },
}));

const Probe = () => {
  const { location, locationError, detectLocation } = useLocation();
  return (
    <>
      <button type="button" onClick={() => detectLocation().catch(() => {})}>Detect</button>
      <p>{location?.address ?? "none"}</p>
      <p>{locationError}</p>
    </>
  );
};

const mockGeolocation = (getCurrentPosition) => {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
};

describe("location detection", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.get.mockResolvedValue({
      stations: [{ stationId: "gorakhpur", name: "Gorakhpur Junction", latitude: 26.7606, longitude: 83.3732 }],
    });
  });

  it("names a detected position after the nearest pilot station", async () => {
    mockGeolocation((success, _error, options) => {
      expect(options.enableHighAccuracy).toBe(false);
      success({ coords: { latitude: 26.77, longitude: 83.37 } });
    });
    render(<LocationProvider><Probe /></LocationProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Detect" }));

    expect(await screen.findByText(/^Near Gorakhpur Junction · \d+\.\d km$/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("userLocation")).address).toMatch(/Gorakhpur Junction/);
  });

  it("explains how to fix an unavailable device location", async () => {
    mockGeolocation((_success, error) => error({ code: 2 }));
    render(<LocationProvider><Probe /></LocationProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Detect" }));

    expect(await screen.findByText(/Privacy & security > Location/)).toBeInTheDocument();
    expect(screen.getByText("none")).toBeInTheDocument();
  });
});
