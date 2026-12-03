import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { api } from "../../api/client";
import { ISSUE_LABELS } from "./issueLabels";

const STATUS_TEXT = {
  open: "We are looking into it. You will hear from us within 24 hours.",
  refunded: "Refunded",
  resolved: "Resolved",
  rejected: "Closed",
};

// Lets the patient report a problem with a delivered order (within 48 hours) and shows its status.
const OrderIssue = ({ order, token, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState("wrong_item");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const issue = order.issue?.status ? order.issue : null;

  if (issue) {
    return (
      <div className={`mt-4 rounded-2xl p-4 text-sm ${issue.status === "open" ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-900"}`}>
        <p className="flex items-center gap-2 font-semibold">
          {issue.status === "open" ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          Problem reported: {ISSUE_LABELS[issue.type] ?? "Other"} · {STATUS_TEXT[issue.status]}
        </p>
        {issue.refundAmount > 0 && <p className="mt-1">Refund: ₹{issue.refundAmount}</p>}
        {issue.resolutionNote && issue.status !== "open" && <p className="mt-1">{issue.resolutionNote}</p>}
      </div>
    );
  }

  if (order.status !== "delivered" || !order.deliveredAt) return null;
  if (openedAt - new Date(order.deliveredAt).getTime() > 48 * 60 * 60 * 1000) return null;

  const submit = async (event) => {
    event.preventDefault();
    setIsSending(true);
    setError("");
    try {
      const result = await api.post(`/orders/${order._id}/issue`, { type, details: details.trim() }, { token });
      onChange({ ...order, issue: result.issue });
      setIsOpen(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="mt-4 ml-2 inline-flex items-center gap-2 rounded-xl border border-amber-200 px-4 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-50"
      >
        <AlertTriangle size={15} /> Report a problem
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
      <p className="font-semibold text-slate-900">What went wrong?</p>
      <select value={type} onChange={(event) => setType(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm" aria-label="Problem type">
        {Object.entries(ISSUE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <textarea
        required
        minLength={10}
        maxLength={1000}
        rows={3}
        value={details}
        onChange={(event) => setDetails(event.target.value)}
        placeholder="Tell us what happened (which medicine, what was wrong)"
        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
        aria-label="Problem details"
      />
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex gap-3">
        <button type="submit" disabled={isSending || details.trim().length < 10} className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50">
          {isSending ? "Sending…" : "Send to support"}
        </button>
        <button type="button" onClick={() => setIsOpen(false)} className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
      </div>
    </form>
  );
};

export default OrderIssue;
