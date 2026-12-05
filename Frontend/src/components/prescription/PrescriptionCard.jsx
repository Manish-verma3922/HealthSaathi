import { useState } from "react";
import { Download, FileText, ShoppingCart } from "lucide-react";
import { Link } from "react-router-dom";
import { openProtectedFile } from "../../utils/openProtectedFile";
import { describeItem } from "./prescriptionText";
import ShareFileButton from "../share/ShareFileButton";

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

// A doctor's e-prescription: medicines, advice, follow-up, PDF download and,
// for the patient, a shortcut to order the medicines.
const PrescriptionCard = ({ appointment, token, orderLink }) => {
  const [error, setError] = useState("");
  const [isOpening, setIsOpening] = useState(false);
  const rx = appointment.ePrescription;
  const items = rx.items ?? [];

  const download = async () => {
    setError("");
    setIsOpening(true);
    try {
      await openProtectedFile(`/prescriptions/${rx.file}/file`, token);
    } catch (openError) {
      setError(openError.message);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <section aria-label="Prescription" className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-bold text-slate-950">
          <FileText size={18} className="text-blue-700" /> Prescription
        </h3>
        <span className="text-xs text-slate-500">Issued {formatDate(rx.issuedAt)}</span>
      </div>
      {rx.diagnosis && (
        <p className="mt-2 text-sm text-slate-700"><strong>Diagnosis:</strong> {rx.diagnosis}</p>
      )}
      {items.length > 0 && (
        <ol className="mt-3 space-y-2">
          {items.map((item, index) => (
            <li key={`${item.name}-${index}`} className="rounded-xl bg-white px-3 py-2 text-sm shadow-sm ring-1 ring-slate-100">
              <p className="font-semibold text-slate-900">{index + 1}. {item.name}</p>
              {describeItem(item) && <p className="mt-0.5 text-slate-600">{describeItem(item)}</p>}
            </li>
          ))}
        </ol>
      )}
      {appointment.doctorNote && (
        <p className="mt-3 text-sm text-slate-700"><strong>Advice:</strong> {appointment.doctorNote}</p>
      )}
      {rx.followUpOn && (
        <p className="mt-2 text-sm text-slate-700"><strong>Follow-up:</strong> {formatDate(rx.followUpOn)}</p>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {rx.file ? (
          <button
            type="button"
            onClick={download}
            disabled={isOpening}
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-60"
          >
            <Download size={16} /> {isOpening ? "Opening..." : "Download PDF"}
          </button>
        ) : (
          <span className="text-xs text-slate-500">The PDF copy is being prepared. Refresh in a moment.</span>
        )}
        {rx.file && orderLink && (
          <ShareFileButton
            path={`/prescriptions/${rx.file}/file`}
            token={token}
            fileName={`prescription-${formatDate(rx.issuedAt).replace(/\s+/g, "-")}`}
            title="Prescription"
            text="My prescription from Health Saathi"
            className="py-2"
          />
        )}
        {orderLink && items.length > 0 && (
          <Link
            to={orderLink}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
          >
            <ShoppingCart size={16} /> Order these medicines
          </Link>
        )}
      </div>
    </section>
  );
};

export default PrescriptionCard;
