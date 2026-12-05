import nodemailer from "nodemailer";

// Transactional email. Three free ways to send, the first one configured is used:
//   1. Brevo   (BREVO_API_KEY)          – 300 emails/day free, works on any host (HTTP API).
//   2. SMTP    (SMTP_USER + SMTP_PASS)  – e.g. Gmail with an App Password, ~500/day free.
//   3. Resend  (RESEND_API_KEY)         – needs your own verified domain to email other people.
// With none of them, development prints the email to the console instead.
const apiUrl = () => (process.env.RESEND_API_URL || "https://api.resend.com").replace(/\/+$/, "");

const provider = () => {
  if (process.env.BREVO_API_KEY) return "brevo";
  if (process.env.SMTP_USER && process.env.SMTP_PASS) return "smtp";
  if (process.env.RESEND_API_KEY) return "resend";
  return null;
};

export const isEmailEnabled = () => Boolean(provider());

// "Name <address>" → { name, email }
const parseFrom = () => {
  const raw = process.env.EMAIL_FROM || (process.env.SMTP_USER ? `Health Saathi <${process.env.SMTP_USER}>` : "Health Saathi <onboarding@resend.dev>");
  const match = raw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { name: match[1] || "Health Saathi", email: match[2] } : { name: "Health Saathi", email: raw.trim() };
};

let transporter;
const smtp = () => {
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
};

// attachments: [{ filename, content: Buffer }] (e.g. a PDF receipt), sent the way each service expects.
const base64Files = (attachments = []) => attachments.map((file) => ({ name: file.filename, content: Buffer.from(file.content).toString("base64") }));

const sendWithBrevo = async ({ to, subject, html, text, attachments }) => {
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: parseFrom(), to: [{ email: to }], subject, htmlContent: html, textContent: text,
      ...(attachments?.length && { attachment: base64Files(attachments) }),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(`(${response.status}) ${body.message || body.code || "unknown error"}`);
  }
};

const sendWithSmtp = async ({ to, subject, html, text, attachments }) => {
  const from = parseFrom();
  await smtp().sendMail({ from: `"${from.name}" <${from.email}>`, to, subject, html, text, attachments });
};

const sendWithResend = async ({ to, subject, html, text, attachments }) => {
  const response = await fetch(`${apiUrl()}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "Health Saathi <onboarding@resend.dev>",
      to: [to],
      subject,
      html,
      text,
      ...(attachments?.length && { attachments: base64Files(attachments).map((file) => ({ filename: file.name, content: file.content })) }),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(`(${response.status}) ${body.message || body.name || "unknown error"}`);
  }
};

const senders = { brevo: sendWithBrevo, smtp: sendWithSmtp, resend: sendWithResend };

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
export const sendEmail = async ({ to, subject, html, text, attachments }) => {
  const via = provider();
  if (!via) {
    if (process.env.NODE_ENV === "test") return false;
    if (process.env.NODE_ENV !== "production") {
      console.log(`
[email not sent: no email service configured]
To: ${to}
Subject: ${subject}
${text}
`);
    } else {
      console.warn(`Email to ${to} skipped: set BREVO_API_KEY, SMTP_USER/SMTP_PASS or RESEND_API_KEY.`);
    }
    return false;
  }
  try {
    await senders[via]({ to, subject, html, text, attachments });
    return true;
  } catch (error) {
    console.error(`Email to ${to} failed (${via}):`, error.message);
    if (via === "resend" && /onboarding@resend\.dev/.test(process.env.EMAIL_FROM || "onboarding@resend.dev")) {
      console.error("Resend's test sender only emails your own Resend account. Set BREVO_API_KEY or SMTP_USER/SMTP_PASS (Gmail) to email patients and partners.");
    }
    return false;
  }
};
