import { useEffect, useRef, useState } from "react";
import { FileCheck2, FileUp, ShieldAlert } from "lucide-react";
import { api } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { readFileForUpload } from "../../utils/readFileForUpload";
import { openProtectedFile } from "../../utils/openProtectedFile";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const PARTNER_ROLES = ["doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];

const formatDate = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// Partners upload their licence (council registration, drug licence…); an admin checks it before approval.
const LicenseUpload = () => {
  const { token, user } = useAuth();
  const inputRef = useRef(null);
  const [state, setState] = useState({ loading: true, license: null, label: "" });
  const [notice, setNotice] = useState({ error: "", message: "" });
  const [isUploading, setIsUploading] = useState(false);
  const isPartner = PARTNER_ROLES.includes(user?.role);

  useEffect(() => {
    if (!token || !isPartner) return undefined;
    const controller = new AbortController();
    api.get("/auth/me/license", { token, signal: controller.signal })
      .then((result) => setState({ loading: false, license: result.license, label: result.label }))
      .catch((error) => {
        if (error.name !== "AbortError") setState((current) => ({ ...current, loading: false }));
      });
    return () => controller.abort();
  }, [token, isPartner]);

  if (!isPartner) return null;

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setIsUploading(true);
    setNotice({ error: "", message: "" });
    try {
      const payload = await readFileForUpload(file);
      const result = await api.post("/auth/me/license", payload, { token });
      setState((current) => ({ ...current, license: result.license }));
      setNotice({ error: "", message: result.message });
    } catch (error) {
      setNotice({ error: error.message, message: "" });
    } finally {
      setIsUploading(false);
    }
  };

  const { license, label, loading } = state;
  return (
    <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" aria-labelledby="license-heading">
      <div className="flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${license ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
          {license ? <FileCheck2 size={22} /> : <ShieldAlert size={22} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="license-heading" className="text-xl font-semibold text-slate-900">Licence document</h2>
          <p className="mt-1 text-sm text-slate-600">
            {label || "Your licence"}. An admin checks it before your account goes live. PDF, JPG or PNG up to 5 MB.
          </p>
          {loading ? (
            <LoadingSkeleton label="Loading…" />
          ) : license ? (
            <p className="mt-3 text-sm text-slate-700">
              Uploaded <strong>{license.fileName}</strong> on {formatDate(license.updatedAt || license.createdAt)}.{" "}
              <button type="button" className="font-semibold text-blue-700" onClick={() => openProtectedFile("/auth/me/license/file", token).catch((error) => setNotice({ error: error.message, message: "" }))}>
                View
              </button>
            </p>
          ) : (
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Not uploaded yet. Upload it to get approved.</p>
          )}
          {notice.message && <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice.message}</p>}
          {notice.error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{notice.error}</p>}
          <input ref={inputRef} type="file" accept="application/pdf,image/*" className="hidden" onChange={upload} aria-label="Licence file" />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            <FileUp size={16} /> {isUploading ? "Uploading…" : license ? "Replace document" : "Upload document"}
          </button>
        </div>
      </div>
    </section>
  );
};

export default LicenseUpload;
