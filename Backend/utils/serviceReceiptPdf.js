// A one-page A4 receipt for a lab test, doctor consultation or home care visit.
// Healthcare services are exempt from GST, so these are plain payment receipts.
import PDFDocument from "pdfkit";
import { clean, formatDate, rupees } from "./orderReceiptPdf.js";

const BLUE = "#4f46e5";
const INK = "#0f172a";
const MUTED = "#475569";
const LINE = "#cbd5e1";

/**
 * @param {object} input
 * @param {string} input.number         Receipt number shown in the header
 * @param {Date}   input.date           Booking date
 * @param {string} input.tagline        One line under the logo
 * @param {{heading: string, name: string, lines: string[]}} input.from  Who gave the service
 * @param {{heading: string, name: string, lines: string[]}} input.to    Who received it
 * @param {{name: string, quantity: number, rate: number, amount: number}[]} input.items
 * @param {[string, number][]} [input.extras]  Charges after the items, e.g. home collection
 * @param {number} input.total
 * @param {string[]} input.notes        Payment and service details under the total
 * @returns {Promise<Buffer>}
 */
export const renderServiceReceiptPdf = ({ number, date, tagline, from, to, items, extras = [], total, notes }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: "Payment receipt", Creator: "Health Saathi" } });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const rule = () => {
      doc.moveDown(0.6);
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.7).strokeColor(LINE).stroke();
      doc.moveDown(0.6);
    };

    doc.font("Helvetica-Bold").fontSize(20).fillColor(BLUE).text("Health Saathi", left, 48);
    doc.font("Helvetica").fontSize(9).fillColor(MUTED).text(clean(tagline), left, doc.y);
    doc.font("Helvetica-Bold").fontSize(14).fillColor(INK).text("Payment receipt", left, 50, { width, align: "right" });
    doc.font("Helvetica").fontSize(9).fillColor(MUTED)
      .text(`Receipt No. ${clean(number)}`, left, doc.y, { width, align: "right" })
      .text(formatDate(date), { width, align: "right" });
    doc.y = Math.max(doc.y, 92);
    rule();

    const top = doc.y;
    const half = width / 2 - 10;
    const party = (block, x) => {
      doc.font("Helvetica-Bold").fontSize(9).fillColor(BLUE).text(block.heading, x, top);
      doc.font("Helvetica-Bold").fontSize(11).fillColor(INK).text(clean(block.name), x, doc.y, { width: half });
      doc.font("Helvetica").fontSize(9).fillColor(MUTED);
      block.lines.filter(Boolean).forEach((line) => doc.text(clean(line), x, doc.y, { width: half }));
      return doc.y;
    };
    const leftBottom = party(from, left);
    doc.y = Math.max(leftBottom, party(to, left + half + 20));
    rule();

    const columns = [
      { label: "#", width: 24, align: "left" },
      { label: "Service", width: width - 24 - 50 - 90 - 90, align: "left" },
      { label: "Qty", width: 50, align: "right" },
      { label: "Rate", width: 90, align: "right" },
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
    items.forEach((item, index) => row([
      String(index + 1), clean(item.name), String(item.quantity), rupees(item.rate), rupees(item.amount),
    ]));

    doc.moveDown(0.8);
    extras.forEach(([label, value]) => {
      doc.font("Helvetica").fontSize(10).fillColor(MUTED).text(label, left + width - 220, doc.y, { width: 120 });
      doc.moveUp().fillColor(INK).text(value ? rupees(value) : "Free", left + width - 100, doc.y, { width: 100, align: "right" });
    });
    doc.moveDown(0.3);
    doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text("Total", left + width - 220, doc.y, { width: 120 });
    doc.moveUp().text(rupees(total), left + width - 100, doc.y, { width: 100, align: "right" });

    doc.moveDown(1.2);
    doc.font("Helvetica").fontSize(10).fillColor(MUTED);
    notes.filter(Boolean).forEach((line) => doc.text(clean(line), left, doc.y, { width }));

    doc.moveDown(2);
    doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.7).strokeColor(LINE).stroke();
    doc.moveDown(0.6);
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(
      "Receipt for a booking on Health Saathi, issued on behalf of the provider named above. Healthcare services are exempt from GST. Keep it for insurance claims and your records.",
      left, doc.y, { width, align: "center" },
    );
    doc.end();
  });
