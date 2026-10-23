// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OtpVerifier from "./OtpVerifier.jsx";
import { api } from "../../api/client.js";
import { sendPhoneCode } from "../../utils/firebasePhone.js";

vi.mock("../../api/client.js", () => ({ api: { post: vi.fn() } }));
vi.mock("../../utils/firebasePhone.js", () => ({ sendPhoneCode: vi.fn() }));

describe("mobile verification through Firebase", () => {
  afterEach(cleanup);
  beforeEach(() => vi.clearAllMocks());

  it("sends the SMS with Firebase and exchanges its token for a sign-up proof", async () => {
    const checkCode = vi.fn().mockResolvedValue("firebase-id-token");
    sendPhoneCode.mockResolvedValue(checkCode);
    api.post.mockResolvedValue({ verificationToken: "proof-mobile" });
    const onVerified = vi.fn();
    render(<OtpVerifier channel="mobile" provider="firebase" value="9876543210" isVerified={false} onVerified={onVerified} />);

    fireEvent.click(screen.getByRole("button", { name: "Send OTP to verify mobile number" }));
    expect(await screen.findByText("We sent a 6-digit code by SMS.")).toBeInTheDocument();
    expect(sendPhoneCode).toHaveBeenCalledWith("9876543210", "mobile-recaptcha");
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("mobile number verification code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));

    await vi.waitFor(() => expect(onVerified).toHaveBeenCalledWith("proof-mobile"));
    expect(checkCode).toHaveBeenCalledWith("123456");
    expect(api.post).toHaveBeenCalledWith("/auth/otp/firebase", { target: "9876543210", idToken: "firebase-id-token" });
  });

  it("shows Firebase errors in plain words", async () => {
    sendPhoneCode.mockRejectedValue(new Error("That mobile number does not look right. Check it and try again."));
    render(<OtpVerifier channel="mobile" provider="firebase" value="12" isVerified={false} onVerified={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Send OTP to verify mobile number" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("does not look right");
  });
});
