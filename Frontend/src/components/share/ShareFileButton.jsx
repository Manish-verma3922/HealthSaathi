import { useState } from "react";
import { Share2 } from "lucide-react";
import { shareProtectedFile } from "../../utils/openProtectedFile";

// Sends a private file (report, prescription) to family or another doctor, e.g. on WhatsApp.
// The file goes straight from this phone; no public link to it is ever created.
const ShareFileButton = ({ path, token, fileName, title, text, label = "Share on WhatsApp", className = "" }) => {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const share = async () => {
    setBusy(true);
    setNote("");
    try {
      const result = await shareProtectedFile(path, token, { fileName, title, text });
      if (result === "downloaded") setNote("Saved to your device. Attach it in WhatsApp to share.");
    } catch (error) {
      setNote(error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        onClick={share}
        disabled={busy}
        className={`inline-flex items-center gap-2 rounded-xl border border-emerald-600 bg-white px-4 py-2.5 text-sm font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60 ${className}`}
      >
        <Share2 size={16} /> {busy ? "Preparing…" : label}
      </button>
      {note && <span role="status" className="mt-1 text-xs text-slate-600">{note}</span>}
    </span>
  );
};

export default ShareFileButton;
