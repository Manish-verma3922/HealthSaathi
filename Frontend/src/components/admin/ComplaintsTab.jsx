import { useState } from "react";
import { Phone } from "lucide-react";
import { api } from "../../api/client";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { formatDate, useAdminData } from "./adminData";
import { ISSUE_LABELS } from "../orders/issueLabels";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const STATUS_LABELS = { open: "Open", refunded: "Refunded", resolved: "Resolved", rejected: "Rejected" };

// One complaint: refund (full or part), mark resolved (e.g. replacement sent) or reject, with a note to the customer.
const IssueCard = ({ order, token, onDone }) => {
  const total = order.total ?? order.subtotal;
  const [amount, setAmount] = useState(String(total));
  const [note, setNote] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const { issue } = order;

  const act = async (action) => {
    setIsBusy(true);
    setError("");
    try {
      const result = await api.patch(`/admin/order-issues/${order._id}`, { action, amount: Number(amount), note }, { token });
      onDone(result.message);
    } catch (requestError) {
      setError(requestError.message);
      setIsBusy(false);
    }
  };

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-bold text-slate-950">{ISSUE_LABELS[issue.type] ?? issue.type}</p>
          <p className="text-xs text-slate-500">
            Order {String(order._id).slice(-8).toUpperCase()} · {order.pharmacy?.name} · reported {formatDate(issue.raisedAt)}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{STATUS_LABELS[issue.status]}</span>
      </div>
      <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-800">{issue.details}</p>
      <p className="mt-2 text-sm text-slate-600">
        {order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")} · Total ₹{total} · {order.paymentMethod === "online" ? "Paid online" : "Cash on delivery"}
      </p>
      <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-slate-500">
        <span>{order.customer?.fullName} · {order.customer?.email}</span>
        <a href={`tel:${order.customer?.mobile}`} className="inline-flex items-center gap-1 text-violet-700"><Phone size={13} /> {order.customer?.mobile}</a>
        {order.pharmacy?.phone && <a href={`tel:${order.pharmacy.phone}`} className="inline-flex items-center gap-1 text-violet-700"><Phone size={13} /> Pharmacy</a>}
      </p>

      {issue.status === "open" ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-[140px_minmax(0,1fr)]">
          <label className="text-sm font-medium text-slate-700">
            Refund (₹)
            <input type="number" min="1" max={total} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Note to the customer
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="e.g. Replacement sent with the next delivery" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="button" disabled={isBusy} onClick={() => act("refund")} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
              Refund ₹{amount || 0}
            </button>
            <button type="button" disabled={isBusy || note.trim().length < 3} onClick={() => act("resolve")} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">
              Mark resolved
            </button>
            <button type="button" disabled={isBusy || note.trim().length < 3} onClick={() => act("reject")} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
              Reject
            </button>
          </div>
          {order.paymentMethod !== "online" && (
            <p className="text-xs text-slate-500 sm:col-span-2">Cash order: after choosing Refund, send the money to the customer by UPI or bank transfer.</p>
          )}
          {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-700">
          {issue.refundAmount > 0 && <>Refunded ₹{issue.refundAmount} ({issue.refundMethod === "razorpay" ? "Razorpay" : "manual"}). </>}
          {issue.resolutionNote}
        </p>
      )}
    </li>
  );
};

const ComplaintsTab = ({ token }) => {
  const [status, setStatus] = useState("open");
  const query = status === "all" ? "" : `?status=${status}`;
  const { data, error, refresh } = useAdminData(`/admin/order-issues${query}`, token);
  const [message, setMessage] = useState("");

  return (
    <div>
      <StatusFilter value={status} onChange={setStatus} options={[["open", "Open"], ["refunded", "Refunded"], ["resolved", "Resolved"], ["rejected", "Rejected"], ["all", "All"]]} />
      <Notice error={error} message={message} />
      {!data ? <LoadingSkeleton label="Loading complaints..." /> : data.orders.length === 0 ? (
        <EmptyState>No complaints here.</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.orders.map((order) => (
            <IssueCard key={order._id} order={order} token={token} onDone={(text) => { setMessage(text); refresh(); }} />
          ))}
        </ul>
      )}
    </div>
  );
};

export default ComplaintsTab;
