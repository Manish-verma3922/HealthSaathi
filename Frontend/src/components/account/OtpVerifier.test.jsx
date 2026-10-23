// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OtpVerifier from "./OtpVerifier.jsx";
import { api } from "../../api/client.js";

vi.mock("../../api/client.js", () => ({ api: { post: vi.fn() } }));

describe("email verification", () => {
  afterEach(cleanup);
  beforeEach(() => vi.clearAllMocks());

  it("emails a code and returns the proof once it is verified", async () => {
    api.post.mockImplementation((path) => Promise.resolve(
      path === "/auth/otp/send"
        ? { message: "We sent a 6-digit code to your email address.", resendAfterSeconds: 60 }
        : { verificationToken: "proof-email" },
    ));
    const onVerified = vi.fn();
    render(<OtpVerifier email=" me@example.com " isVerified={false} onVerified={onVerified} />);

    fireEvent.click(screen.getByRole("button", { name: "Send OTP to verify email" }));
    expect(await screen.findByText("We sent a 6-digit code to your email address.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend in 60s" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Email verification code"), { target: { value: "12a3456" } });
    expect(screen.getByLabelText("Email verification code")).toHaveValue("123456");
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    await vi.waitFor(() => expect(onVerified).toHaveBeenCalledWith("proof-email"));
    expect(api.post).toHaveBeenCalledWith("/auth/otp/send", { email: "me@example.com" });
    expect(api.post).toHaveBeenCalledWith("/auth/otp/verify", { email: "me@example.com", code: "123456" });
  });

  it("shows why a code was refused", async () => {
    api.post.mockImplementation((path) => (path === "/auth/otp/send"
      ? Promise.resolve({ message: "Sent.", resendAfterSeconds: 60 })
      : Promise.reject(new Error("That code is not correct. 4 attempts left."))));
    render(<OtpVerifier email="me@example.com" isVerified={false} onVerified={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Send OTP to verify email" }));
    fireEvent.change(await screen.findByLabelText("Email verification code"), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("4 attempts left");
  });
});
