// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Register from "./Register.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { api } from "../api/client.js";

vi.mock("../api/client.js", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}));

const renderRegister = () =>
  render(
    <AppProviders>
      <MemoryRouter>
        <Register />
      </MemoryRouter>
    </AppProviders>,
  );

// Sends and enters the email code; the mock API accepts any 6 digits.
const verifyEmail = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Send OTP to verify email" }));
  const codeInput = await screen.findByLabelText("Email verification code");
  fireEvent.change(codeInput, { target: { value: "123456" } });
  fireEvent.click(within(codeInput.parentElement).getByRole("button", { name: "Verify" }));
};

describe("registration", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.get.mockResolvedValue({ emailRequired: true });
    api.post.mockImplementation((path) => {
      if (path === "/auth/otp/send") return Promise.resolve({ message: "We sent a 6-digit code.", resendAfterSeconds: 60 });
      if (path === "/auth/otp/verify") return Promise.resolve({ verificationToken: "proof-email" });
      return Promise.reject(new Error("Registration details were rejected."));
    });
  });

  it("requires matching passwords, a verified email and accepted terms", async () => {
    const { container } = renderRegister();
    const submit = () => fireEvent.submit(container.querySelector("form"));

    fireEvent.click(screen.getByRole("button", { name: /Patient/ }));
    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "me@example.com" } });
    fireEvent.change(screen.getByLabelText("Mobile Number"), { target: { value: "9876543210" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "first-password" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "different-password" } });
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent("Passwords do not match");

    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "first-password" } });
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent("Please verify your email with the OTP first.");
    // Mobile numbers are not verified by code.
    expect(screen.queryByRole("button", { name: /verify mobile/i })).not.toBeInTheDocument();

    await verifyEmail();
    expect(await screen.findByText("Verified")).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith("/auth/otp/send", { email: "me@example.com" });
    expect(api.post).toHaveBeenCalledWith("/auth/otp/verify", { email: "me@example.com", code: "123456" });

    submit();
    expect(screen.getByRole("alert")).toHaveTextContent("Please accept the Terms of Service");

    fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the Terms of Service/ }));
    submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Registration details were rejected.");
    expect(api.post).toHaveBeenLastCalledWith(
      "/auth/register",
      expect.objectContaining({
        email: "me@example.com",
        acceptedTerms: true,
        verification: { email: "proof-email" },
      }),
    );
  });

  it("lets nurses and home care agencies register and asks which visits they do", async () => {
    api.get.mockResolvedValue({ emailRequired: false });
    const { container } = renderRegister();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fireEvent.click(screen.getByRole("button", { name: /Home Care Partner/ }));
    expect(screen.getByText("Home Care Partner Information")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "nurse-password" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), { target: { value: "nurse-password" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /I agree to the Terms of Service/ }));

    fireEvent.submit(container.querySelector("form"));
    expect(await screen.findByText(/Choose at least one kind of home visit/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: /Physiotherapy/ }));
    fireEvent.submit(container.querySelector("form"));
    expect(await screen.findByText(/Please choose your licence document/)).toBeInTheDocument();
  });

  it("asks to verify again when a verified email is edited", async () => {
    renderRegister();
    fireEvent.click(screen.getByRole("button", { name: /Patient/ }));
    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "me@example.com" } });
    await verifyEmail();
    expect(await screen.findByText("Verified")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Email Address"), { target: { value: "other@example.com" } });
    expect(screen.queryByText("Verified")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Send OTP to verify email/ })).toBeInTheDocument();
  });
});
