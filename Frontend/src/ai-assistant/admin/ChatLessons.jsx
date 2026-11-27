import { useState } from "react";
import { CheckCircle2, MessagesSquare, XCircle } from "lucide-react";
import { useAdminData } from "../../components/admin/adminData";
import { aiApi } from "../api";

const STATUS = {
  learning: ["Waiting", "bg-slate-100 text-slate-700 ring-slate-200", "Not used yet: needs a 👍 from the patient or your approval."],
  trusted: ["Trusted 👍", "bg-emerald-50 text-emerald-800 ring-emerald-200", "The patient found it helpful; the model uses it."],
  approved: ["Approved", "bg-blue-50 text-blue-800 ring-blue-200", "Approved by an admin; the model uses it."],
  rejected: ["Rejected", "bg-rose-50 text-rose-800 ring-rose-200", "Never used."],
};

const Lesson = ({ lesson, token, onChanged }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [label, tone, hint] = STATUS[lesson.status];

  const review = async (status) => {
    setBusy(true);
    setError("");
    try {
      await aiApi.reviewLesson(lesson._id, { status }, token);
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start gap-2">
        <p className="min-w-0 flex-1 font-semibold text-slate-900">{lesson.questions[0]}</p>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${tone}`} title={hint}>{label}</span>
      </div>
      {lesson.questions.length > 1 && <p className="mt-1 text-xs text-slate-500">Also asked as: {lesson.questions.slice(1).join(" · ")}</p>}
      <p className="mt-2 text-sm text-slate-700">{lesson.answer}</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {lesson.status !== "approved" && (
          <button type="button" disabled={busy} onClick={() => review("approved")} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50"><CheckCircle2 size={15} /> Approve</button>
        )}
        {lesson.status !== "rejected" && (
          <button type="button" disabled={busy} onClick={() => review("rejected")} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 px-3 py-1.5 text-sm font-semibold text-rose-700 disabled:opacity-50"><XCircle size={15} /> Reject</button>
        )}
        {lesson.reviewedAt && (
          <button type="button" disabled={busy} onClick={() => review("auto")} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Follow the patient's vote</button>
        )}
      </div>
    </li>
  );
};

// Questions & answers the assistant learned from its own chats (with the local AI, Ollama).
const ChatLessons = ({ token, onChanged }) => {
  const [filter, setFilter] = useState("learning");
  const lessonsData = useAdminData(`/ai-assistant/admin/lessons${filter ? `?status=${filter}` : ""}`, token);
  const lessons = lessonsData.data?.lessons ?? [];

  const refresh = async () => {
    await Promise.all([lessonsData.refresh(), onChanged?.()]);
  };

  return (
    <section className="space-y-3 rounded-2xl border border-violet-200 bg-violet-50/40 p-5">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900"><MessagesSquare size={16} className="text-violet-600" /> Learned from chats</h3>
        <p className="text-xs text-slate-500">
          The local AI reads finished chats and turns useful answers into questions &amp; answers. One is added to the model when the patient
          taps 👍 or you approve it.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter chat lessons">
        {[...Object.entries(STATUS).map(([id, [label]]) => [id, label]), ["", "All"]].map(([id, label]) => (
          <button key={id || "all"} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${filter === id ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
            {label}
          </button>
        ))}
      </div>
      {lessonsData.error && <p role="alert" className="text-sm text-rose-800">{lessonsData.error}</p>}
      {lessonsData.data && !lessons.length ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center text-sm text-slate-500">Nothing here yet.</p>
      ) : (
        <ul className="space-y-3">
          {lessons.map((lesson) => <Lesson key={lesson._id} lesson={lesson} token={token} onChanged={refresh} />)}
        </ul>
      )}
    </section>
  );
};

export default ChatLessons;
