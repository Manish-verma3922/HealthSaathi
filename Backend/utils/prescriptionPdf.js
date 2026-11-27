// Renders a doctor's e-prescription as an A4 PDF.
import PDFDocument from "pdfkit";

const IST = "Asia/Kolkata";
const BLUE = "#1d4ed8";
const INK = "#0f172a";
const MUTED = "#475569";
const LINE = "#cbd5e1";

// The built-in PDF fonts cover Latin text only; anything else would print as junk.
const clean = (value) => String(value ?? "").replace(/₹/g, "Rs. ").replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "").trim();

const formatDate = (value, withTime = false) => new Date(value).toLocaleString("en-IN", {
  timeZone: IST,
  day: "numeric",
  month: "short",
  year: "numeric",
  ...(withTime && { hour: "numeric", minute: "2-digit" }),
});

const ageOf = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
};

const GENDERS = { male: "Male", female: "Female", other: "Other" };

// A medicine line as one readable sentence, e.g. "1 tablet · 1-0-1 · 5 days · after food".
export const describeItem = (item) =>
  [item.dosage, item.frequency, item.durationDays && `${item.durationDays} day${item.durationDays === 1 ? "" : "s"}`, item.instructions]
    .filter(Boolean)
    .join(" · ");

/**
 * @param {object} input
 * @param {object} input.appointment  Appointment with ePrescription, doctorNote, scheduledAt, consultationMode
 * @param {object} input.doctor       DoctorProfile
 * @param {object} input.patient      User (fullName, mobile)
 * @param {object} [input.profile]    PatientProfile (dateOfBirth, gender)
 * @returns {Promise<Buffer>}
 */
export const renderPrescriptionPdf = ({ appointment, doctor, patient, profile }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      info: { Title: "e-Prescription", Author: clean(doctor.name), Creator: "Health Saathi" },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const rx = appointment.ePrescription;
    const rxNumber = String(appointment._id).slice(-8).toUpperCase();

    const rule = (gap = 10) => {
      doc.moveDown(0.4);
      doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.7).strokeColor(LINE).stroke();
      doc.y += gap;
    };
    const heading = (text) => {
      doc.moveDown(0.6);
      doc.font("Helvetica-Bold").fontSize(10).fillColor(BLUE).text(text.toUpperCase(), left, doc.y, { characterSpacing: 1 });
      doc.moveDown(0.3);
    };
    const ensureSpace = (height) => {
      if (doc.y + height > doc.page.height - doc.page.margins.bottom - 40) doc.addPage();
    };

    // ---- Header ----
    doc.font("Helvetica-Bold").fontSize(20).fillColor(BLUE).text("Health Saathi", left, 48);
    doc.font("Helvetica").fontSize(9).fillColor(MUTED).text("Online consultation & medicine delivery", left, doc.y);
    doc.font("Helvetica-Bold").fontSize(14).fillColor(INK).text("e-Prescription", left, 50, { width, align: "right" });
    doc.font("Helvetica").fontSize(9).fillColor(MUTED)
      .text(`Rx No. ${rxNumber}`, left, doc.y, { width, align: "right" })
      .text(`Issued ${formatDate(rx.issuedAt, true)}`, { width, align: "right" });
    doc.y = Math.max(doc.y, 92);
    rule(12);

    // ---- Doctor and patient ----
    const top = doc.y;
    const half = width / 2 - 10;
    doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text(clean(doctor.name), left, top, { width: half });
    doc.font("Helvetica").fontSize(9.5).fillColor(MUTED);
    [
      clean(doctor.qualification),
      clean(doctor.specialization),
      `Reg. No. ${clean(doctor.registrationNumber)}`,
      clean(doctor.clinicName),
      clean(doctor.clinicAddress),
    ].filter(Boolean).forEach((line) => doc.text(line, { width: half }));
    const doctorBottom = doc.y;

    const right = left + half + 20;
    const age = ageOf(profile?.dateOfBirth);
    doc.font("Helvetica-Bold").fontSize(12).fillColor(INK).text(clean(patient.fullName) || "Patient", right, top, { width: half });
    doc.font("Helvetica").fontSize(9.5).fillColor(MUTED);
    [
      [age !== null && `${age} years`, GENDERS[profile?.gender]].filter(Boolean).join(" · "),
      patient.mobile && `Mobile ${clean(patient.mobile)}`,
      `Consulted ${formatDate(appointment.consultationStartedAt || appointment.scheduledAt, true)}`,
      appointment.consultationMode === "online" ? "Online consultation" : "In-clinic consultation",
    ].filter(Boolean).forEach((line) => doc.text(line, right, doc.y, { width: half }));
    doc.y = Math.max(doctorBottom, doc.y);
    rule(4);

    if (appointment.patientNote) {
      heading("Complaint");
      doc.font("Helvetica").fontSize(10).fillColor(INK).text(clean(appointment.patientNote), left, doc.y, { width });
    }
    if (rx.diagnosis) {
      heading("Diagnosis");
      doc.font("Helvetica").fontSize(10).fillColor(INK).text(clean(rx.diagnosis), left, doc.y, { width });
    }

    // ---- Medicines ----
    if (rx.items?.length) {
      doc.moveDown(0.6);
      doc.font("Helvetica-Bold").fontSize(22).fillColor(BLUE).text("Rx", left, doc.y);
      const columns = [
        { label: "#", width: 22 },
        { label: "Medicine", width: 150 },
        { label: "Dosage", width: 75 },
        { label: "Frequency", width: 80 },
        { label: "Days", width: 40 },
        { label: "Instructions", width: width - 22 - 150 - 75 - 80 - 40 },
      ];
      const drawRow = (cells, { bold = false, shade = false } = {}) => {
        doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9.5);
        const height = Math.max(...cells.map((cell, index) =>
          doc.heightOfString(cell || "-", { width: columns[index].width - 8 }))) + 10;
        ensureSpace(height);
        const y = doc.y;
        if (shade) doc.rect(left, y, width, height).fill("#eff6ff");
        let x = left;
        cells.forEach((cell, index) => {
          doc.fillColor(bold ? BLUE : INK).text(cell || "-", x + 4, y + 5, { width: columns[index].width - 8 });
          x += columns[index].width;
        });
        doc.y = y + height;
        doc.moveTo(left, doc.y).lineTo(left + width, doc.y).lineWidth(0.5).strokeColor(LINE).stroke();
      };
      drawRow(columns.map((column) => column.label), { bold: true, shade: true });
      rx.items.forEach((item, index) => drawRow([
        String(index + 1),
        clean(item.name),
        clean(item.dosage),
        clean(item.frequency),
        item.durationDays ? String(item.durationDays) : "",
        clean(item.instructions),
      ]));
    }

    if (appointment.doctorNote) {
      ensureSpace(60);
      heading("Advice");
      doc.font("Helvetica").fontSize(10).fillColor(INK).text(clean(appointment.doctorNote), left, doc.y, { width });
    }
    if (rx.followUpOn) {
      ensureSpace(40);
      heading("Follow-up");
      doc.font("Helvetica").fontSize(10).fillColor(INK).text(`Please follow up on ${formatDate(rx.followUpOn)}.`, left, doc.y, { width });
    }

    // ---- Signature and footer ----
    ensureSpace(90);
    doc.moveDown(2);
    doc.font("Helvetica-Bold").fontSize(10.5).fillColor(INK).text(clean(doctor.name), left, doc.y, { width, align: "right" });
    doc.font("Helvetica").fontSize(9).fillColor(MUTED)
      .text(`Reg. No. ${clean(doctor.registrationNumber)}`, { width, align: "right" })
      .text("Digitally issued through Health Saathi", { width, align: "right" });
    doc.moveDown(1.2);
    rule(6);
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(
      "This prescription is valid only for the patient named above. Take medicines exactly as prescribed. "
      + "In an emergency, call 112 or visit the nearest hospital.",
      left,
      doc.y,
      { width, align: "center" },
    );

    doc.end();
  });
