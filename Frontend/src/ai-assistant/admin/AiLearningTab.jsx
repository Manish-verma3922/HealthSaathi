import { useState } from "react";
import { BrainCircuit, CheckCircle2, Loader2, RefreshCw, ThumbsDown, ThumbsUp, XCircle } from "lucide-react";
import { useAdminData } from "../../components/admin/adminData";
import { aiApi } from "../api";
import ChatLessons from "./ChatLessons";

const STATUS = {
  learning: ["Learning", "bg-slate-100 text-slate-700 ring-slate-200", "Not shown to patients yet — waiting for more doctors to agree."],
  trusted: ["Trusted", "bg-emerald-50 text-emerald-800 ring-emerald-200", "Enough doctors agree; patients see it."],
  approved: ["Approved", "bg-blue-50 text-blue-800 ring-blue-200", "Approved by an admin; patients see it."],
  rejected: ["Rejected", "bg-rose-50 text-rose-800 ring-rose-200", "Blocked by an admin; never shown to patients."],
};

const Stat = ({ label, value }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-extrabold text-slate-900">{value ?? "–"}</p>
  </div>
);

const Insight = ({ insight, token, onChanged }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [label, tone, hint] = STATUS[insight.status];

  const review = async (status) => {
    setBusy(true);
    setError("");
    try {
      await aiApi.reviewInsight(insight._id, { status }, token);
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold text-slate-900">{insight.condition}</h3>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${tone}`} title={hint}>{label}</span>
        <span className="ml-auto text-xs text-slate-500">{insight.caseCount} consultations · {insight.doctorCount} doctors</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
      <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Symptoms</p>
          <p className="mt-1 text-slate-700">{insight.symptoms.map((s) => `${s.name} (${s.count})`).join(", ") || "—"}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Medicines doctors chose</p>
          <ul className="mt-1 space-y-0.5 text-slate-700">
            {insight.medicines.slice(0, 6).map((m) => <li key={m.name}>{m.name} {m.dosage} {m.frequency && `· ${m.frequency}`} <span className="text-slate-400">({m.count})</span></li>)}
            {!insight.medicines.length && <li>—</li>}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">Doctor advice</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700">
            {insight.advice.slice(0, 4).map((a) => <li key={a.name}>{a.name}</li>)}
            {!insight.advice.length && <li className="list-none">—</li>}
          </ul>
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {insight.status !== "approved" && (
          <button type="button" disabled={busy} onClick={() => review("approved")} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50"><CheckCircle2 size={15} /> Approve</button>
        )}
        {insight.status !== "rejected" && (
          <button type="button" disabled={busy} onClick={() => review("rejected")} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 px-3 py-1.5 text-sm font-semibold text-rose-700 disabled:opacity-50"><XCircle size={15} /> Reject</button>
        )}
        {insight.reviewedAt && (
          <button type="button" disabled={busy} onClick={() => review("auto")} className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Let the assistant decide</button>
        )}
      </div>
    </li>
  );
};

const AiLearningTab = ({ token }) => {
  const [filter, setFilter] = useState("");
  const [learning, setLearning] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const statsData = useAdminData("/ai-assistant/admin/stats", token);
  const insightsData = useAdminData(`/ai-assistant/admin/insights${filter ? `?status=${filter}` : ""}`, token);
  const stats = statsData.data;
  const insights = insightsData.data?.insights ?? [];
  const loading = !insightsData.data && !insightsData.error;
  const error = actionError || statsData.error || insightsData.error;

  const load = async () => {
    await Promise.all([statsData.refresh(), insightsData.refresh()]);
  };

  const learnNow = async () => {
    setLearning(true);
    setNotice("");
    try {
      setNotice((await aiApi.learnNow(token)).message);
      await load();
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setLearning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><BrainCircuit size={20} className="text-violet-600" /> AI assistant learning</h2>
          <p className="text-sm text-slate-500">The assistant studies completed consultations (anonymised) and learns what platform doctors do for each condition.</p>
        </div>
        <button type="button" onClick={learnNow} disabled={learning} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          {learning ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Learn now
        </button>
      </div>
      {notice && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Conversations" value={stats?.sessions} />
        <Stat label="This week" value={stats?.sessionsThisWeek} />
        <Stat label="Emergencies flagged" value={stats?.emergencies} />
        <Stat label="Cases learned" value={stats?.casesLearned} />
        <Stat label="Helpful 👍" value={stats?.helpful} />
        <Stat label="Not helpful 👎" value={stats?.notHelpful} />
      </div>
      {stats?.model && (
        <p className="text-sm text-slate-600">
          Trained model: <b>{stats.model.diseases}</b> diseases ({stats.model.fromYourFiles} from your files, {stats.model.fromDoctors} from doctors,{" "}
          {stats.model.fromDataset} from the dataset) and <b>{stats.model.answers}</b> answers
          {stats.model.fromChats ? ` (${stats.model.fromChats} learned from chats)` : ""} — last trained{" "}
          {new Date(stats.model.trainedAt).toLocaleString()}. "Learn now" also retrains it.
        </p>
      )}

      <ChatLessons token={token} onChanged={statsData.refresh} />

      {stats?.recentComplaints?.length > 0 && (
        <section className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-rose-900"><ThumbsDown size={15} /> Recent answers patients found unhelpful</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {stats.recentComplaints.map((item, index) => (
              <li key={index} className="rounded-xl bg-white p-3 ring-1 ring-rose-100">
                <p className="text-xs text-slate-500">{item.sessionTitle}</p>
                <p className="mt-1 text-slate-700">{item.answer}…</p>
                {item.comment && <p className="mt-1 text-rose-800">“{item.comment}”</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {stats?.feedbackByCondition?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-900">What patients think, by condition</h3>
          <p className="text-xs text-slate-500">The assistant reads this before answering similar questions. Mostly 👎 → it sends patients to a doctor sooner.</p>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {stats.feedbackByCondition.map((item) => (
              <li key={item._id} className="flex items-center justify-between py-2">
                <span className="text-slate-800">{item.condition}</span>
                <span className="flex gap-3 text-xs font-semibold"><span className="text-emerald-700">👍 {item.helpful}</span><span className="text-rose-700">👎 {item.notHelpful}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter insights">
        {[["", "All"], ...Object.entries(STATUS).map(([id, [label]]) => [id, label])].map(([id, label]) => (
          <button key={id || "all"} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${filter === id ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading…</p>
      ) : insights.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          <ThumbsUp size={18} className="mx-auto mb-2 text-slate-400" />
          Nothing learned yet. When doctors complete consultations with a diagnosis, the assistant learns from them here.
        </p>
      ) : (
        <ul className="space-y-4">
          {insights.map((insight) => <Insight key={insight._id} insight={insight} token={token} onChanged={load} />)}
        </ul>
      )}
    </div>
  );
};

export default AiLearningTab;
