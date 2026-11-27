// A one-page A4 receipt for a medicine order.
import PDFDocument from "pdfkit";

const BLUE = "#4f46e5";
const INK = "#0f172a";
const MUTED = "#475569";
const LINE = "#cbd5e1";

// The built-in PDF fonts cover Latin text only.
const clean = (value) => String(value ?? "").replace(/₹/g, "Rs. ").replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "").trim();
const rupees = (value) => `Rs. ${Number(value ?? 0).toFixed(2)}`;
const formatDate = (value) => new Date(value).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
});

const PAYMENT_TEXT = {
  paid: "Paid online",
  refund_pending: "Refund in progress",
  refunded: "Refunded",
  refund_failed: "Refund pending",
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
    doc.font("Helvetica-Bold").fontSize(14).fillColor(INK).text("Order receipt", left, 50, { width, align: "right" });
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
      { label: "Medicine", width: width - 24 - 50 - 80 - 90, align: "left" },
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
      String(index + 1), clean(item.name), String(item.quantity), rupees(item.unitPrice), rupees(item.lineTotal),
    ]));

    // Totals
    doc.moveDown(0.8);
    const totals = [
      ["Medicines", rupees(order.subtotal)],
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
      "This is a receipt for your order on Health Saathi, issued on behalf of the pharmacy named above. Keep it for your records.",
      left, doc.y, { width, align: "center" },
    );
    doc.end();
  });
