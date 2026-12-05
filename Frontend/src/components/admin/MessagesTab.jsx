import { useState } from "react";
import { Mail, Phone } from "lucide-react";
import { api } from "../../api/client";
import { formatDate, useAdminData } from "./adminData";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";
import { EmptyState, Notice, StatusFilter } from "./shared";
import { btn, cardClass } from "./styles";

const TOPICS = {
  general: "General",
  order: "Order",
  consultation: "Consultation",
  payment: "Payment / refund",
  account: "Account",
  partner: "Partner",
  feedback: "Feedback",
  complaint: "Complaint",
};
const STATUS = {
  open: ["Open", "bg-amber-50 text-amber-800 ring-amber-200"],
  in_progress: ["In progress", "bg-blue-50 text-blue-800 ring-blue-200"],
  resolved: ["Resolved", "bg-green-50 text-green-800 ring-green-200"],
};

const Message = ({ item, token, onChanged }) => {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = async (body) => {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/admin/messages/${item._id}`, body, { token });
      setReply("");
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const [label, tone] = STATUS[item.status];
  return (
    <li className={cardClass}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-bold text-slate-900">{item.reference}</span>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{TOPICS[item.topic]}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${tone}`}>{label}</span>
        <span className="ml-auto text-xs text-slate-400">{formatDate(item.createdAt)}</span>
      </div>
      <p className="mt-3 font-semibold text-slate-900">{item.name}{item.user && <span className="ml-2 text-xs font-normal text-slate-500">(registered user)</span>}</p>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
        <a href={`mailto:${item.email}`} className="inline-flex items-center gap-1 text-indigo-700"><Mail size={14} /> {item.email}</a>
        {item.phone && <a href={`tel:${item.phone}`} className="inline-flex items-center gap-1 text-indigo-700"><Phone size={14} /> {item.phone}</a>}
        {item.relatedId && <span>About: {item.relatedId}</span>}
      </p>
      <p className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-700">{item.message}</p>
      {item.reply && (
        <p className="mt-3 whitespace-pre-line rounded-xl bg-green-50 p-3 text-sm leading-6 text-green-900"><strong>Your reply ({formatDate(item.repliedAt)}):</strong> {item.reply}</p>
      )}
      <Notice error={error} />
      <div className="mt-4 space-y-2">
        <textarea
          rows={2}
          maxLength={3000}
          value={reply}
          onChange={(event) => setReply(event.target.value)}
          placeholder="Write a reply — it is emailed to the sender and marks the message resolved"
          aria-label={`Reply to ${item.reference}`}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || reply.trim().length < 2} onClick={() => update({ reply })} className={btn.primary}>Send reply</button>
          {item.status !== "in_progress" && (
            <button type="button" disabled={busy} onClick={() => update({ status: "in_progress" })} className={btn.secondary}>Mark in progress</button>
          )}
          {item.status !== "resolved" && (
            <button type="button" disabled={busy} onClick={() => update({ status: "resolved" })} className={btn.secondary}>Mark resolved</button>
          )}
        </div>
      </div>
    </li>
  );
};

// Messages sent through the Contact Us page.
const MessagesTab = ({ token }) => {
  const [status, setStatus] = useState("open");
  const { data, error, refresh } = useAdminData(`/admin/messages${status ? `?status=${status}` : ""}`, token);

  return (
    <div>
      <StatusFilter
        value={status}
        onChange={setStatus}
        options={[["open", "Open", data?.counts?.open], ["in_progress", "In progress", data?.counts?.in_progress], ["resolved", "Resolved"], ["", "All"]]}
      />
      <Notice error={error} />
      {!data ? (
        <LoadingSkeleton label="Loading messages…" />
      ) : data.messages.length === 0 ? (
        <EmptyState>No messages here.</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.messages.map((item) => <Message key={item._id} item={item} token={token} onChanged={refresh} />)}
        </ul>
      )}
    </div>
  );
};

export default MessagesTab;
