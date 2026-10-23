// Transactional email through Resend (https://resend.com/docs/api-reference/emails/send-email).
// Without RESEND_API_KEY, development prints the email to the console instead,
// so flows such as password reset can still be tested locally.
const apiUrl = () => (process.env.RESEND_API_URL || "https://api.resend.com").replace(/\/+$/, "");

export const isEmailEnabled = () => Boolean(process.env.RESEND_API_KEY);

// The website address used in links inside emails: the first CLIENT_ORIGIN entry.
export const clientUrl = () =>
  (process.env.CLIENT_URL || (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",")[0]).trim().replace(/\/+$/, "");

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);

// A plain, widely supported layout: heading, paragraphs and an optional button.
export const renderEmail = ({ heading, paragraphs, button, footer }) => {
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="font-size:14px;font-weight:bold;color:#1d4ed8;letter-spacing:1px">HEALTH SAATHI</td></tr>
<tr><td style="padding-top:12px;font-size:22px;font-weight:bold">${escapeHtml(heading)}</td></tr>
${paragraphs.map((text) => `<tr><td style="padding-top:12px;font-size:15px;line-height:22px;color:#334155">${escapeHtml(text)}</td></tr>`).join("")}
${button ? `<tr><td style="padding-top:24px"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px">${escapeHtml(button.label)}</a></td></tr>
<tr><td style="padding-top:16px;font-size:12px;color:#64748b;word-break:break-all">If the button does not work, open: ${escapeHtml(button.url)}</td></tr>` : ""}
${footer ? `<tr><td style="padding-top:24px;font-size:12px;color:#64748b">${escapeHtml(footer)}</td></tr>` : ""}
</table></td></tr></table></body></html>`;
  const text = [heading, ...paragraphs, button ? `${button.label}: ${button.url}` : "", footer ?? ""].filter(Boolean).join("\n\n");
  return { html, text };
};

// Sends one email. Never throws: failures are logged so a slow or down email
// provider cannot break the request that triggered the email.
export const sendEmail = async ({ to, subject, html, text }) => {
  if (!isEmailEnabled()) {
    if (process.env.NODE_ENV === "test") return false;
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n[email not sent: RESEND_API_KEY missing]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    } else {
      console.warn(`Email to ${to} skipped: RESEND_API_KEY is not configured.`);
    }
    return false;
  }
  try {
    const response = await fetch(`${apiUrl()}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Health Saathi <onboarding@resend.dev>",
        to: [to],
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      console.error(`Email to ${to} failed (${response.status}):`, body.message || body.name || "unknown error");
      return false;
    }
    return true;
  } catch (error) {
    console.error(`Email to ${to} failed:`, error.message);
    return false;
  }
};
