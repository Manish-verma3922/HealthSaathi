// Emails the people in ALERT_EMAIL (comma-separated) when something breaks on the server,
// so problems are noticed even when nobody has the admin panel open.
// The same alert is sent at most once per ALERT_REPEAT_MINUTES (default 30).
import { renderEmail, sendEmail } from "./email.js";

const lastSent = new Map();

const recipients = () =>
  String(process.env.ALERT_EMAIL || "").split(",").map((email) => email.trim()).filter(Boolean);

export const isAlertingEnabled = () => recipients().length > 0 && process.env.NODE_ENV !== "test";

// Never throws.
export const sendAlert = async ({ key, subject, lines = [] }) => {
  try {
    if (!isAlertingEnabled()) return false;
    const repeatMs = Math.max(1, Number(process.env.ALERT_REPEAT_MINUTES || 30)) * 60 * 1000;
    const now = Date.now();
    if (key && now - (lastSent.get(key) ?? 0) < repeatMs) return false;
    if (key) lastSent.set(key, now);
    if (lastSent.size > 500) lastSent.delete(lastSent.keys().next().value);
    const { html, text } = renderEmail({
      heading: subject,
      paragraphs: [...lines, `Server time: ${new Date().toISOString()}`],
      footer: "Open the admin panel → Errors for details.",
    });
    await Promise.all(recipients().map((to) => sendEmail({ to, subject: `[Health Saathi alert] ${subject}`, html, text })));
    return true;
  } catch (error) {
    console.error("Could not send alert:", error.message);
    return false;
  }
};
