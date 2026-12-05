import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { canInstall, isInstalled, isIosSafari, onInstallAvailability, promptInstall } from "../../utils/installApp";

// "Install app" button: shown only when the browser can install the site, plus a hint on iPhone.
const InstallAppButton = ({ className = "" }) => {
  const [available, setAvailable] = useState(canInstall);
  const [showIosHint, setShowIosHint] = useState(false);
  useEffect(() => onInstallAvailability(setAvailable), []);

  if (isInstalled()) return null;
  if (!available && isIosSafari()) {
    return (
      <div className={className}>
        <button type="button" onClick={() => setShowIosHint((value) => !value)} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15">
          <Download size={16} /> Install app
        </button>
        {showIosHint && <p className="mt-2 text-xs text-slate-300">Tap the Share button in Safari, then “Add to Home Screen”.</p>}
      </div>
    );
  }
  if (!available) return null;
  return (
    <button type="button" onClick={() => promptInstall()} className={`inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/20 hover:bg-white/15 ${className}`}>
      <Download size={16} /> Install Health Saathi app
    </button>
  );
};

export default InstallAppButton;
