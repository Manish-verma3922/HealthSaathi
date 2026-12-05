import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import ContactMessage, { CONTACT_STATUSES, CONTACT_TOPICS } from "../models/ContactMessage.js";
import User from "../models/User.js";
import { inBackground, notify } from "../utils/notify.js";
import { clientUrl, renderEmail, sendEmail } from "../utils/email.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REFERENCE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TOPIC_LABELS = {
  general: "General question",
  order: "Medicine order",
  consultation: "Doctor consultation",
  payment: "Payment or refund",
  account: "Account or login",
  partner: "Partnering with us",
  feedback: "Feedback or suggestion",
  complaint: "Complaint / grievance",
};

const newReference = () => `HS-${Array.from({ length: 6 }, () => REFERENCE_CHARS[randomInt(REFERENCE_CHARS.length)]).join("")}`;
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

// Tells every active admin (in-app + email), and the SUPPORT_EMAIL inbox(es) if set.
// The sender also gets an email confirming we received the message.
const alertSupport = async (contact) => {
  const admins = await User.find({ role: "admin", isActive: true }).select("_id email").lean();
  await notify(admins.map((admin) => admin._id), {
    type: "contact.new",
    title: `New message ${contact.reference} · ${TOPIC_LABELS[contact.topic]}`,
    body: `${contact.name}: ${contact.message.slice(0, 120)}`,
    link: "/admin",
  });

  const supportInboxes = (process.env.SUPPORT_EMAIL || "").split(",").map((value) => value.trim()).filter(Boolean);
  const recipients = [...new Set([...supportInboxes, ...admins.map((admin) => admin.email).filter(Boolean)].map((value) => value.toLowerCase()))];
  const { html, text: plain } = renderEmail({
    heading: `${TOPIC_LABELS[contact.topic]} · ${contact.reference}`,
    paragraphs: [
      `From ${contact.name} <${contact.email}>${contact.phone ? `, ${contact.phone}` : ""}`,
      contact.relatedId ? `About: ${contact.relatedId}` : "",
      contact.message,
    ].filter(Boolean),
    button: { label: "Open admin panel", url: `${clientUrl()}/admin` },
    footer: "Reply from the admin panel so the reply is saved and emailed to the sender.",
  });
  const subject = `[${contact.reference}] New contact message · ${TOPIC_LABELS[contact.topic]}`;

  const receipt = renderEmail({
    heading: `We got your message (${contact.reference})`,
    paragraphs: [
      `Hi ${contact.name},`,
      "Thank you for writing to Health Saathi. Our team will reply to this email address, usually within one working day.",
      `Your message: “${contact.message.slice(0, 500)}”`,
    ],
    footer: `Keep your reference number ${contact.reference} for any follow-up.`,
  });

  await Promise.all([
    ...recipients.map((to) => sendEmail({ to, subject, html, text: plain })),
    sendEmail({ to: contact.email, subject: `We received your message ${contact.reference}`, html: receipt.html, text: receipt.text }),
  ]);
};

// Public: anyone can write to us. Signed-in users are linked to their account.
// Body: { name, email, phone, topic, relatedId, message }.
export const submitContact = async (req, res, next) => {
  try {
    const body = req.body || {};
    const name = text(body.name, 120);
    const email = text(body.email, 254).toLowerCase();
    const phone = text(body.phone, 15).replace(/[^\d+]/g, "");
    const message = text(body.message, 3000);
    const topic = CONTACT_TOPICS.includes(body.topic) ? body.topic : "general";
    if (name.length < 2) return res.status(400).json({ message: "Please enter your name." });
    if (!EMAIL_PATTERN.test(email)) return res.status(400).json({ message: "Please enter a valid email address so we can reply." });
    if (phone && !/^\+?\d{10,13}$/.test(phone)) return res.status(400).json({ message: "Please enter a valid phone number or leave it empty." });
    if (message.length < 10) return res.status(400).json({ message: "Please tell us a little more (at least 10 characters)." });

    let contact;
    for (let attempt = 0; attempt < 3 && !contact; attempt += 1) {
      try {
        contact = await ContactMessage.create({
          reference: newReference(),
          user: req.user?._id ?? null,
          name,
          email,
          phone,
          topic,
          relatedId: text(body.relatedId, 40),
          message,
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    inBackground(alertSupport(contact));
    return res.status(201).json({
      message: `Thank you! Your reference is ${contact.reference}. We usually reply within one working day.`,
      reference: contact.reference,
    });
  } catch (error) {
    return next(error);
  }
};

// Admin inbox. Query: ?status=open|in_progress|resolved
export const listContactMessages = async (req, res, next) => {
  try {
    const filter = CONTACT_STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    const [messages, counts] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1 }).limit(200).lean(),
      ContactMessage.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);
    return res.json({
      messages,
      counts: Object.fromEntries(CONTACT_STATUSES.map((status) => [status, counts.find((row) => row._id === status)?.count ?? 0])),
    });
  } catch (error) {
    return next(error);
  }
};

// Admin: change the status and/or send a reply. Body: { status, reply }.
export const updateContactMessage = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.messageId)) return res.status(400).json({ message: "Message identifier is invalid." });
    const contact = await ContactMessage.findById(req.params.messageId);
    if (!contact) return res.status(404).json({ message: "Message was not found." });
    const { status } = req.body || {};
    const reply = text(req.body?.reply, 3000);
    if (status !== undefined && !CONTACT_STATUSES.includes(status)) return res.status(400).json({ message: "Choose a valid status." });
    if (status) contact.status = status;
    contact.handledBy = req.user._id;
    if (reply) {
      contact.reply = reply;
      contact.repliedAt = new Date();
      if (!status) contact.status = "resolved";
    }
    await contact.save();

    if (reply) {
      const { html, text: plain } = renderEmail({
        heading: `Reply to your message ${contact.reference}`,
        paragraphs: [`Hi ${contact.name},`, reply, `Your message: “${contact.message.slice(0, 500)}”`],
      });
      inBackground(sendEmail({ to: contact.email, subject: `Re: your Health Saathi message ${contact.reference}`, html, text: plain }));
      if (contact.user) {
        inBackground(notify(contact.user, {
          type: "contact.reply",
          title: `We replied to your message ${contact.reference}`,
          body: reply.slice(0, 160),
          link: "/notifications",
        }));
      }
    }
    return res.json({ message: reply ? "Reply sent." : "Message updated.", contact });
  } catch (error) {
    return next(error);
  }
};
