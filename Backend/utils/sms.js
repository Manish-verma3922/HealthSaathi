// OTP text messages through MSG91 (https://docs.msg91.com/otp).
// Needs MSG91_AUTH_KEY and MSG91_OTP_TEMPLATE_ID (a DLT-approved template containing ##OTP##).
// Without them, development prints the code to the console; production refuses.

export const isSmsEnabled = () => Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_OTP_TEMPLATE_ID);

// Indian numbers are sent with the 91 country code and no "+".
const toMsg91Number = (mobile) => {
  const digits = mobile.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
};

// Returns true when the message was handed to the provider (or printed in development).
export const sendOtpSms = async (mobile, code) => {
  if (!isSmsEnabled()) {
    if (process.env.NODE_ENV === "production") {
      const error = new Error("SMS verification is not configured yet. Please try again later.");
      error.status = 503;
      throw error;
    }
    if (process.env.NODE_ENV !== "test") console.log(`\n[SMS not sent: MSG91 not configured] OTP for ${mobile}: ${code}\n`);
    return true;
  }
  const url = new URL(`${(process.env.MSG91_API_URL || "https://control.msg91.com/api/v5").replace(/\/+$/, "")}/otp`);
  url.searchParams.set("template_id", process.env.MSG91_OTP_TEMPLATE_ID);
  url.searchParams.set("mobile", toMsg91Number(mobile));
  url.searchParams.set("otp", code);
  const response = await fetch(url, {
    method: "POST",
    headers: { authkey: process.env.MSG91_AUTH_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.type === "error") {
    console.error("MSG91 OTP failed:", body.message || response.status);
    const error = new Error("We could not send the SMS. Check the number and try again.");
    error.status = 502;
    throw error;
  }
  return true;
};
