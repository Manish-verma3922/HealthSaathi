// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import GetApp from "./GetApp.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { ANDROID_APK_URL } from "../utils/appDownload.js";

vi.mock("../api/client.js", () => ({
  API_BASE_URL: "http://localhost:5000/api",
  api: { get: vi.fn().mockResolvedValue({}), post: vi.fn().mockResolvedValue({}), patch: vi.fn(), delete: vi.fn() },
}));

describe("Get the app page", () => {
  afterEach(cleanup);

  it("downloads the Android APK and explains how to install it", () => {
    render(<AppProviders><MemoryRouter><GetApp /></MemoryRouter></AppProviders>);
    const download = screen.getByRole("link", { name: /Download for Android/ });
    expect(download).toHaveAttribute("href", ANDROID_APK_URL);
    expect(ANDROID_APK_URL).toMatch(/^https:\/\/expo\.dev\/artifacts\/eas\/.+\.apk$/);
    expect(screen.getByRole("heading", { name: "Install in 3 easy steps" })).toBeInTheDocument();
    expect(screen.getByTitle("Scan to open this page on your phone")).toBeInTheDocument();
  });
});
