import { useState } from "react";
import { Download } from "lucide-react";
import { openProtectedFile } from "../../utils/openProtectedFile";

// Opens the PDF payment receipt of a booking, for insurance claims and office reimbursement.
const ReceiptButton = ({ path, token, onError, className = "" }) => {
  const [opening, setOpening] = useState(false);
  const open = async () => {
    setOpening(true);
    try {
      await openProtectedFile(path, token);
    } catch (failure) {
      onError?.(failure.message);
    } finally {
      setOpening(false);
    }
  };
  return (
    <button
      type="button"
      onClick={open}
      disabled={opening}
      className={`inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-60 ${className}`}
    >
      <Download size={15} /> {opening ? "Opening…" : "Download receipt"}
    </button>
  );
};

export default ReceiptButton;
