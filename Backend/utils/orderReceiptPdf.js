// A one-page A4 receipt for a medicine order.
import PDFDocument from "pdfkit";
import Pharmacy from "../models/Pharmacy.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import User from "../models/User.js";

const BLUE = "#4f46e5";
const INK = "#0f172a";
const MUTED = "#475569";
const LINE = "#cbd5e1";

// The built-in PDF fonts cover Latin text only.
export const clean = (value) => String(value ?? "").replace(/₹/g, "Rs. ").replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "").trim();
export const rupees = (value) => `Rs. ${Number(value ?? 0).toFixed(2)}`;
export const formatDate = (value) => new Date(value).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
});

const PAYMENT_TEXT = {
  paid: "Paid online",
  refund_pending: "Refund in progress",
  refunded: "Refunded",
  refund_failed: "Refund pending",
};

// Prices include GST. Splits a GST-inclusive amount into taxable value and tax.
export const splitGst = (amount, rate) => {
  const taxable = Math.round((amount / (1 + rate / 100)) * 100) / 100;
  return { taxable, tax: Math.round((amount - taxable) * 100) / 100 };
};

// Totals per GST slab, plus overall taxable value and tax, for the receipt.
export const gstSummary = (items) => {
  const slabs = new Map();
  for (const item of items) {
    const rate = item.gstRate ?? 12;
    const { taxable, tax } = splitGst(item.lineTotal, rate);
    const slab = slabs.get(rate) ?? { rate, taxable: 0, tax: 0 };
    slab.taxable = Math.round((slab.taxable + taxable) * 100) / 100;
    slab.tax = Math.round((slab.tax + tax) * 100) / 100;
    slabs.set(rate, slab);
  }
  const list = [...slabs.values()].sort((a, b) => a.rate - b.rate);
  return {
    slabs: list,
    taxable: Math.round(list.reduce((sum, slab) => sum + slab.taxable, 0) * 100) / 100,
    tax: Math.round(list.reduce((sum, slab) => sum + slab.tax, 0) * 100) / 100,
  };
};

/**
 * @param {object} input
 * @param {object} input.order     Order with items, subtotal, deliveryFee, total, delivery, payment fields
 * @param {object} input.pharmacy  Pharmacy (name, address, city, phone)
 * @param {object} [input.store]   MedicalStoreProfile (gstNumber, drugLicenseNumber)
 * @param {object} input.customer  User (fullName, mobile, email)
 * @returns {Promise<Buffer>}
 */
export const renderOrderReceiptPdf = ({ order, pharmacy, store, customer }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: "Order receipt", Creator: "Health Saathi" } });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const orderNo = String(order._id).slice(-8).toUpperCase();
    const rule = () => {
      doc.moveDown(0.6);
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.7).strokeColor(LINE).stroke();
      doc.moveDown(0.6);
    };

    // Header
    doc.font("Helvetica-Bold").fontSize(20).fillColor(BLUE).text("Health Saathi", left, 48);
    doc.font("Helvetica").fontSize(9).fillColor(MUTED).text("Medicines delivered from licensed pharmacies", left, doc.y);
    // With the pharmacy's GSTIN this is a tax invoice; without one it is a plain receipt.
    const isTaxInvoice = Boolean(store?.gstNumber);
    doc.font("Helvetica-Bold").fontSize(14).fillColor(INK).text(isTaxInvoice ? "Tax invoice" : "Order receipt", left, 50, { width, align: "right" });
    doc.font("Helvetica").fontSize(9).fillColor(MUTED)
      .text(`Order No. ${orderNo}`, left, doc.y, { width, align: "right" })
      .text(formatDate(order.createdAt), { width, align: "right" });
    doc.y = Math.max(doc.y, 92);
    rule();

    // Sold by / delivered to
    const top = doc.y;
    const half = width / 2 - 10;
    doc.font("Helvetica-Bold").fontSize(9).fillColor(BLUE).text("SOLD BY", left, top);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(INK).text(clean(pharmacy?.name), left, doc.y, { width: half });
    doc.font("Helvetica").fontSize(9).fillColor(MUTED);
    [
      clean([pharmacy?.address, pharmacy?.city].filter(Boolean).join(", ")),
      pharmacy?.phone && `Phone ${clean(pharmacy.phone)}`,
      store?.drugLicenseNumber && `Drug licence ${clean(store.drugLicenseNumber)}`,
      store?.gstNumber && `GSTIN ${clean(store.gstNumber)}`,
    ].filter(Boolean).forEach((line) => doc.text(line, left, doc.y, { width: half }));
    const leftBottom = doc.y;

    const right = left + half + 20;
    doc.font("Helvetica-Bold").fontSize(9).fillColor(BLUE).text("DELIVERED TO", right, top);
    doc.font("Helvetica-Bold").fontSize(11).fillColor(INK).text(clean(order.patientName || customer?.fullName), right, doc.y, { width: half });
    doc.font("Helvetica").fontSize(9).fillColor(MUTED);
    const delivery = order.delivery ?? {};
    [
      delivery.mode === "station"
        ? `Station handover · Train ${clean(delivery.trainNumber)}, coach ${clean(delivery.coachNumber)}`
        : clean(delivery.address),
      customer?.mobile && `Mobile ${clean(customer.mobile)}`,
    ].filter(Boolean).forEach((line) => doc.text(line, right, doc.y, { width: half }));
    doc.y = Math.max(leftBottom, doc.y);
    rule();

    // Items
    const columns = [
      { label: "#", width: 24, align: "left" },
      { label: "Medicine", width: width - 24 - 50 - 50 - 80 - 90, align: "left" },
      { label: "GST", width: 50, align: "right" },
      { label: "Qty", width: 50, align: "right" },
      { label: "Rate", width: 80, align: "right" },
      { label: "Amount", width: 90, align: "right" },
    ];
    const row = (cells, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9.5).fillColor(bold ? BLUE : INK);
      const y = doc.y;
      const height = Math.max(...cells.map((cell, index) => doc.heightOfString(cell, { width: columns[index].width - 6 }))) + 8;
      let x = left;
      cells.forEach((cell, index) => {
        doc.text(cell, x + 3, y + 4, { width: columns[index].width - 6, align: columns[index].align });
        x += columns[index].width;
      });
      doc.y = y + height;
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.5).strokeColor(LINE).stroke();
    };
    row(columns.map((column) => column.label), true);
    order.items.forEach((item, index) => row([
      String(index + 1), clean(item.name), `${item.gstRate ?? 12}%`, String(item.quantity), rupees(item.unitPrice), rupees(item.lineTotal),
    ]));

    // Totals
    doc.moveDown(0.8);
    const gst = gstSummary(order.items);
    const totals = [
      ["Taxable value", rupees(gst.taxable)],
      // Same-state sale: GST is split equally into central and state tax.
      ...gst.slabs.filter((slab) => slab.tax > 0).flatMap((slab) => [
        [`CGST @ ${slab.rate / 2}%`, rupees(slab.tax / 2)],
        [`SGST @ ${slab.rate / 2}%`, rupees(slab.tax / 2)],
      ]),
      ["Medicines (incl. GST)", rupees(order.subtotal)],
      ["Delivery", order.deliveryFee ? rupees(order.deliveryFee) : "Free"],
    ];
    totals.forEach(([label, value]) => {
      doc.font("Helvetica").fontSize(10).fillColor(MUTED).text(label, left + width - 220, doc.y, { width: 120 });
      doc.moveUp().font("Helvetica").fillColor(INK).text(value, left + width - 100, doc.y, { width: 100, align: "right" });
    });
    doc.moveDown(0.3);
    doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text("Total", left + width - 220, doc.y, { width: 120 });
    doc.moveUp().text(rupees(order.total ?? order.subtotal), left + width - 100, doc.y, { width: 100, align: "right" });

    doc.moveDown(1.2);
    const payment = order.paymentMethod === "online"
      ? PAYMENT_TEXT[order.paymentStatus] ?? "Online payment pending"
      : order.payment?.cashCollectedAt ? "Paid in cash on delivery" : "Cash on delivery";
    doc.font("Helvetica").fontSize(10).fillColor(MUTED).text(`Payment: ${payment}`, left, doc.y, { width });
    if (order.deliveredAt) doc.text(`Delivered: ${formatDate(order.deliveredAt)}`, left, doc.y, { width });

    doc.moveDown(2);
    doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.7).strokeColor(LINE).stroke();
    doc.moveDown(0.6);
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(
      `${isTaxInvoice ? "Tax invoice" : "Receipt"} for your order on Health Saathi, issued on behalf of the pharmacy named above. Prices include GST. Keep it for your records.`,
      left, doc.y, { width, align: "center" },
    );
    doc.end();
  });

// Loads what the receipt needs for one order and renders it. Used for downloads and email.
export const buildOrderReceipt = async (order, customer) => {
  const pharmacy = await Pharmacy.findById(order.pharmacy).select("name address city phone owner").lean();
  const store = pharmacy?.owner
    ? await MedicalStoreProfile.findOne({ user: pharmacy.owner }).select("gstNumber drugLicenseNumber").lean()
    : null;
  const buyer = customer ?? await User.findById(order.customer).select("fullName mobile").lean();
  const content = await renderOrderReceiptPdf({ order, pharmacy, store, customer: buyer });
  return { filename: `Receipt-${String(order._id).slice(-8).toUpperCase()}.pdf`, content };
};
