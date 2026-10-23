// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LocationPicker from "./LocationPicker.jsx";
import { LocationProvider } from "../context/LocationContext.jsx";
import { useLocation } from "../context/useLocation.js";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn() },
}));

const hazratganj = {
  label: "Hazratganj, Lucknow 226027",
  displayName: "Hazratganj, Lucknow, Uttar Pradesh, 226027, India",
  latitude: 26.8548,
  longitude: 80.9447,
};

const CurrentAddress = () => <p data-testid="current">{useLocation().location?.address ?? "none"}</p>;

const renderPicker = (onClose = vi.fn()) => {
  render(
    <LocationProvider>
      <LocationPicker onClose={onClose} />
      <CurrentAddress />
    </LocationProvider>,
  );
  return onClose;
};

describe("location picker", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("searches by pincode or area and sets the chosen place", async () => {
    api.get.mockResolvedValue({ places: [hazratganj] });
    const onClose = renderPicker();

    fireEvent.change(screen.getByLabelText("Pincode, area or city"), { target: { value: "hazratganj" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Hazratganj, Lucknow 226027/ }));

    expect(api.get).toHaveBeenCalledWith("/location/search?q=hazratganj");
    expect(screen.getByTestId("current")).toHaveTextContent("Hazratganj, Lucknow 226027");
    expect(JSON.parse(localStorage.getItem("userLocation")).latitude).toBe(26.8548);
    expect(onClose).toHaveBeenCalled();
  });

  it("names the device position with the address lookup", async () => {
    api.get.mockImplementation((path) =>
      Promise.resolve(path.startsWith("/location/reverse") ? { place: hazratganj } : { stations: [] }));
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: (success) => success({ coords: { latitude: 26.8548, longitude: 80.9447 } }) },
    });
    renderPicker();

    fireEvent.click(screen.getByRole("button", { name: "Use my current location" }));

    expect(await screen.findByText("Hazratganj, Lucknow 226027", { selector: "[data-testid=current]" })).toBeInTheDocument();
  });

  it("asks for a longer search before calling the API", () => {
    renderPicker();
    fireEvent.change(screen.getByLabelText("Pincode, area or city"), { target: { value: "ab" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 3 characters");
    expect(api.get).not.toHaveBeenCalled();
  });
});
