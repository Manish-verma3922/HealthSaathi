import { useEffect, useRef, useState } from "react";
import {
  Baby, Check, Flame, GraduationCap, Menu, Pill, ShieldCheck, Sparkles, SquarePen, Thermometer, Volume2, VolumeX,
} from "lucide-react";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/useAuth";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import ChatMessage from "./components/ChatMessage";
import Composer from "./components/Composer";
import PatientDetails from "./components/PatientDetails";
import Sidebar from "./components/Sidebar";
import { TRIAGE } from "./triage";
import { aiApi } from "./api";
import { useChatHistory } from "./useChatHistory";
import { canSpeak, speak, stopSpeaking } from "./voice";

const SUGGESTIONS = [
  { icon: Thermometer, tone: "bg-rose-50 text-rose-600", title: "Bukhar aur badan dard", text: "Mujhe 2 din se bukhar aur badan dard hai" },
  { icon: Flame, tone: "bg-amber-50 text-amber-600", title: "Khane ke baad jalan", text: "Khana khane ke baad seene mein jalan hoti hai" },
  { icon: Pill, tone: "bg-indigo-50 text-indigo-600", title: "Dawa ki jaankari", text: "Dolo 650 kis kaam aati hai aur iske side effects kya hain?" },
  { icon: Baby, tone: "bg-teal-50 text-teal-600", title: "Bacche ko loose motion", text: "Mere 5 saal ke bacche ko loose motion ho rahe hain" },
];

// What the assistant can help with, shown on the empty screen.
const ABILITIES = ["Lakshan se andaza", "Dawa aur dose", "Gharelu dekhbhaal", "Kab doctor/hospital jaayein"];

const AIAssistantPage = () => {
  useDocumentTitle("AI Health Assistant");
  const { token, user } = useAuth();
  const history = useChatHistory(token);
  const [status, setStatus] = useState(null);
  const [session, setSession] = useState(null);
  const [details, setDetails] = useState({ forSelf: true });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // The answer that just arrived is typed out; older ones show at once.
  const [animateId, setAnimateId] = useState(null);
  // A question asked by voice gets its answer read aloud; typed questions are answered in text only.
  const [speaking, setSpeaking] = useState(false);
  const endRef = useRef(null);

  const messages = session?.messages ?? [];
  const guestToken = session ? history.guestTokenFor(session._id) : null;

  useEffect(() => {
    aiApi.status().then(setStatus).catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages.length, busy]);

  useEffect(() => stopSpeaking, []);

  const quiet = () => {
    stopSpeaking();
    setSpeaking(false);
  };

  const newChat = () => {
    quiet();
    setSession(null);
    setDetails({ forSelf: true });
    setError("");
    setSidebarOpen(false);
  };

  const openChat = async (id) => {
    setError("");
    setSidebarOpen(false);
    try {
      const { session: loaded } = await aiApi.getSession(id, token, history.guestTokenFor(id));
      setAnimateId(null);
      setSession(loaded);
    } catch (requestError) {
      if (requestError.status === 404) history.remove(id);
      setError(requestError.message);
    }
  };

  const renameChat = async (id, title) => {
    try {
      await aiApi.rename(id, title, token, history.guestTokenFor(id));
      history.upsert({ id, title, updatedAt: history.items.find((item) => item.id === id)?.updatedAt });
      if (session?._id === id) setSession((current) => ({ ...current, title }));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteChat = async (id) => {
    try {
      await aiApi.remove(id, token, history.guestTokenFor(id));
    } catch (requestError) {
      if (requestError.status !== 404) {
        setError(requestError.message);
        return;
      }
    }
    history.remove(id);
    if (session?._id === id) newChat();
  };

  const send = async (value = text, { spoken = false } = {}) => {
    const message = value.trim();
    if (!message || busy) return;
    quiet();
    setError("");
    setBusy(true);
    setText("");
    let current = session;
    let currentGuestToken = guestToken;
    const pending = { _id: "pending", role: "user", text: message };
    try {
      if (!current) {
        const created = await aiApi.createSession(details, token);
        current = created.session;
        currentGuestToken = created.guestToken || null;
        history.upsert({ id: current._id, title: message.slice(0, 80), ...(currentGuestToken && { guestToken: currentGuestToken }) });
      }
      setSession({ ...current, messages: [...current.messages, pending] });
      const result = await aiApi.send(current._id, message, token, currentGuestToken);
      const title = current.messages.length ? current.title : message.slice(0, 80);
      setAnimateId(result.assistantMessage._id);
      setSession({ ...current, title, lastTriage: result.lastTriage, messages: [...current.messages, result.userMessage, result.assistantMessage] });
      history.upsert({ id: current._id, title, lastTriage: result.lastTriage });
      if (spoken && speak(result.assistantMessage?.text, { onEnd: () => setSpeaking(false) })) setSpeaking(true);
    } catch (requestError) {
      setError(requestError.message);
      setText(message);
      if (current) setSession({ ...current, messages: current.messages.filter((m) => m._id !== pending._id) });
    } finally {
      setBusy(false);
    }
  };

  const regenerate = async () => {
    if (!session || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await aiApi.regenerate(session._id, token, guestToken);
      setAnimateId(result.assistantMessage._id);
      setSession((current) => ({ ...current, lastTriage: result.lastTriage, messages: [...current.messages.slice(0, -1), result.assistantMessage] }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const giveFeedback = async (messageId, helpful, comment = "") => {
    try {
      const { feedback } = await aiApi.feedback(session._id, messageId, { helpful, comment }, token, guestToken);
      setSession((current) => ({ ...current, messages: current.messages.map((m) => (m._id === messageId ? { ...m, feedback } : m)) }));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  // The verdict shows once there is one, not while the assistant is still asking questions.
  const stillAsking = messages.findLast((message) => message.role === "assistant")?.assessment?.stage === "gathering";
  const triage = !stillAsking && session?.lastTriage && TRIAGE[session.lastTriage];
  const empty = messages.length === 0;

  return (
    <div className="flex h-dvh flex-col bg-white">
      <Navbar />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar
          items={history.items}
          activeId={session?._id}
          onNew={newChat}
          onOpen={openChat}
          onRename={renameChat}
          onDelete={deleteChat}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          signedIn={Boolean(user)}
        />

        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200/70 bg-white/80 px-3 backdrop-blur sm:px-5">
            <button type="button" onClick={() => setSidebarOpen(true)} aria-label="Open history" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"><Menu size={18} /></button>
            <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-teal-400 to-indigo-500 text-white sm:flex"><Sparkles size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-900">
                Health Saathi AI
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">{status?.mode === "ai" ? "Claude" : status?.mode === "local" ? "Local AI" : status?.model ? "Trained" : "Basic"}</span>
              </p>
              <p className="flex items-center gap-1.5 text-xs text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Aapka health saathi · 24×7</p>
            </div>
            {triage && <span className={`hidden rounded-full px-3 py-1 text-xs font-bold sm:inline ${triage.tone}`}>{triage.label}</span>}
            <button type="button" onClick={newChat} aria-label="New chat" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"><SquarePen size={18} /></button>
          </header>

          <div className="ai-chat-scroll flex-1 overflow-y-auto bg-linear-to-b from-slate-50 to-indigo-50/40" aria-live="polite">
            {empty ? (
              <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-10">
                <div className="text-center">
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-linear-to-br from-teal-400 to-indigo-500 text-white shadow-lg shadow-indigo-200"><Sparkles size={30} /></span>
                  <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    Namaste{user?.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}! 🙏
                  </h1>
                  <p className="mt-1 text-lg font-medium text-slate-700">Aaj aapko kya takleef hai?</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {ABILITIES.map((item) => (
                      <span key={item} className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                        <Check size={12} className="text-emerald-500" /> {item}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-7"><PatientDetails value={details} onChange={setDetails} signedIn={Boolean(token)} /></div>
                <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-400">Ya inme se chuniye</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((item) => (
                    <button key={item.title} type="button" disabled={busy} onClick={() => send(item.text)} className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}><item.icon size={19} /></span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-800">{item.title}</span>
                        <span className="block truncate text-xs text-slate-500">{item.text}</span>
                      </span>
                    </button>
                  ))}
                </div>
                {status?.learnedConditions > 0 && (
                  <p className="mt-6 flex items-center justify-center gap-2 text-xs text-violet-700">
                    <GraduationCap size={14} /> Health Saathi doctors ke {status.casesLearned} consultations se seekha hua
                  </p>
                )}
              </div>
            ) : (
              <ul className="mx-auto max-w-3xl space-y-6 px-4 py-8">
                {messages.map((message, index) => (
                  <ChatMessage
                    key={message._id}
                    message={message}
                    isLast={index === messages.length - 1}
                    animate={message._id === animateId}
                    onFeedback={giveFeedback}
                    onRegenerate={regenerate}
                    onQuickReply={send}
                    busy={busy}
                  />
                ))}
                {busy && (
                  <li className="flex gap-3" aria-label="Assistant is thinking">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-teal-400 to-indigo-500 text-white"><Sparkles size={17} /></span>
                    <span className="flex items-center gap-2 rounded-3xl rounded-tl-md border border-slate-200/80 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                      <span className="flex gap-1">
                        {[0, 150, 300].map((delay) => <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-indigo-400" style={{ animationDelay: `${delay}ms` }} />)}
                      </span>
                      Soch raha hoon…
                    </span>
                  </li>
                )}
                <li ref={endRef} aria-hidden="true" />
              </ul>
            )}
          </div>

          <div className="shrink-0 border-t border-slate-200/70 bg-white px-4 pb-4 pt-3">
            <div className="mx-auto max-w-3xl">
              {error && <p role="alert" className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
              {speaking && (
                <div role="status" className="mb-2 flex items-center justify-between gap-3 rounded-xl bg-indigo-50 px-3 py-2 text-sm text-indigo-800">
                  <span className="flex items-center gap-2"><Volume2 size={16} className="animate-pulse" /> Jawab bol raha hoon…</span>
                  <button type="button" onClick={quiet} aria-label="Stop speaking" className="flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700">
                    <VolumeX size={14} /> Roko
                  </button>
                </div>
              )}
              <Composer
                value={text}
                onChange={(value) => {
                  if (speaking) quiet();
                  setText(value);
                }}
                onSend={() => send()}
                onVoiceStart={quiet}
                onVoice={(heard) => {
                  const question = text.trim() ? `${text.trim()} ${heard}` : heard;
                  if (busy) setText(question);
                  else send(question, { spoken: canSpeak });
                }}
                busy={busy}
                autoFocus
              />
              <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
                <ShieldCheck size={12} /> AI galti kar sakta hai aur doctor ki jagah nahi le sakta. Emergency mein 112 call karein.
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

// Start fresh whenever the signed-in account changes.
const AIAssistantRoute = () => {
  const { token } = useAuth();
  return <AIAssistantPage key={token || "visitor"} />;
};

export default AIAssistantRoute;
