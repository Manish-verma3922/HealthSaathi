import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Camera, ClipboardList, Lock, Paperclip, Phone, SendHorizontal, Video, X } from "lucide-react";
import SignInRequired from "../components/account/SignInRequired";
import ChatMessages from "../components/consultation/ChatMessages";
import CallScreen from "../components/consultation/CallScreen";
import { useCall } from "../components/consultation/useCall";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import { readFileForUpload } from "../utils/readFileForUpload";
import { useRealtimeConnected, useRealtimeEvent, useRealtimeRoom } from "../realtime/useRealtime";
import PatientHealthPanel from "../components/consultation/PatientHealthPanel";

const POLL_MS = 2500;
const HIDDEN_POLL_MS = 6000;
// With live updates connected, new messages arrive as events; polling is only a safety net.
const LIVE_POLL_MS = 15000;

const formatWhen = (value) =>
  new Date(value).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const Avatar = ({ person }) =>
  person?.profileImage ? (
    <img src={person.profileImage} alt="" className="h-10 w-10 rounded-full object-cover" />
  ) : (
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-800">
      {person?.name?.[0]?.toUpperCase() ?? "?"}
    </span>
  );

const secondsUntil = (value) => Math.max(0, Math.round((new Date(value).getTime() - Date.now()) / 1000));

// Shown to the patient after "Consult now" until the doctor accepts (the room then opens by itself).
const WaitingForDoctor = ({ consultation, appointmentId, token, onCancelled }) => {
  const [left, setLeft] = useState(() => secondsUntil(consultation.requestExpiresAt));
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setLeft(secondsUntil(consultation.requestExpiresAt)), 1000);
    return () => clearInterval(timer);
  }, [consultation.requestExpiresAt]);

  const cancel = async () => {
    setCancelling(true);
    try {
      await api.patch(`/appointments/${appointmentId}/cancel`, undefined, { token });
      onCancelled();
    } catch (cancelError) {
      setError(cancelError.message);
      setCancelling(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-emerald-800 px-6 text-center text-white">
      <span className="relative flex h-28 w-28 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
        {consultation.other.profileImage ? (
          <img src={consultation.other.profileImage} alt="" className="relative h-24 w-24 rounded-full object-cover ring-4 ring-white/30" />
        ) : (
          <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-emerald-600 text-3xl font-bold ring-4 ring-white/30">
            {consultation.other.name?.[0]}
          </span>
        )}
      </span>
      <h1 className="mt-6 text-2xl font-bold">Connecting you to {consultation.other.name}</h1>
      <p className="mt-2 text-sm text-emerald-100">
        {left > 0 ? `Waiting for the doctor to accept… ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Checking with the doctor…"}
      </p>
      <p className="mt-1 text-xs text-emerald-200">The chat and call open here automatically once the doctor accepts.</p>
      {error && <p role="alert" className="mt-3 text-sm text-amber-200">{error}</p>}
      <button type="button" disabled={cancelling} onClick={cancel} className="mt-8 rounded-full bg-white/15 px-6 py-2.5 text-sm font-semibold hover:bg-white/25 disabled:opacity-60">
        {cancelling ? "Cancelling..." : "Cancel request"}
      </button>
    </main>
  );
};

// Keeps the chat in sync: loads new messages and the call state every few seconds.
const useRoom = (appointmentId, token, enabled) => {
  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [lastReadByOther, setLastReadByOther] = useState(null);
  const [call, setCall] = useState(null);
  const [error, setError] = useState("");
  const lastIdRef = useRef("");

  const addMessages = useCallback((incoming) => {
    if (!incoming.length) return;
    setMessages((current) => {
      const known = new Set(current.map((message) => message._id));
      const fresh = incoming.filter((message) => !known.has(message._id));
      return fresh.length ? [...current, ...fresh].sort((a, b) => (a._id < b._id ? -1 : 1)) : current;
    });
    const newest = incoming.at(-1)._id;
    if (newest > lastIdRef.current) lastIdRef.current = newest;
  }, []);

  const loadRoom = useCallback((signal) => api.get(`/consultations/${appointmentId}`, { token, signal })
    .then((result) => {
      setRoom(result);
      setCall(result.call);
    }), [appointmentId, token]);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    loadRoom(controller.signal)
      .catch((requestError) => requestError.name !== "AbortError" && setError(requestError.message));
    return () => controller.abort();
  }, [enabled, loadRoom]);

  // While an instant request waits for the doctor, check every few seconds whether they accepted.
  const waitingForDoctor = room?.consultation?.status === "requested";
  // The doctor accepting (or the request expiring) arrives as a notification.
  useRealtimeEvent(enabled && waitingForDoctor ? "notification:new" : [], () => loadRoom().catch(() => {}));
  useEffect(() => {
    if (!enabled || !waitingForDoctor) return undefined;
    const timer = setInterval(() => loadRoom().catch(() => {}), 3000);
    return () => clearInterval(timer);
  }, [enabled, waitingForDoctor, loadRoom]);

  const poll = useCallback(async () => {
    const after = lastIdRef.current ? `?after=${lastIdRef.current}` : "";
    const result = await api.get(`/consultations/${appointmentId}/messages${after}`, { token });
    addMessages(result.messages);
    setLastReadByOther(result.lastReadByOther);
    setCall(result.call);
  }, [appointmentId, token, addMessages]);

  const live = useRealtimeConnected();
  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);
  useRealtimeRoom("appointment", enabled ? appointmentId : null);
  useRealtimeEvent(
    enabled && room ? ["consultation:message", "consultation:read", "consultation:call"] : [],
    () => poll().catch(() => {}),
  );

  useEffect(() => {
    if (!enabled || !room) return undefined;
    let stopped = false;
    let timer;
    const tick = async () => {
      try {
        await poll();
      } catch {
        // Try again on the next tick.
      }
      if (!stopped) timer = setTimeout(tick, liveRef.current ? LIVE_POLL_MS : document.hidden ? HIDDEN_POLL_MS : POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [enabled, room, poll]);

  return { room, messages, lastReadByOther, call, error, addMessages, poll, reload: loadRoom };
};

const Consultation = () => {
  const { appointmentId } = useParams();
  const { token, user } = useAuth();
  const allowed = Boolean(token && ["patient", "doctor"].includes(user?.role));
  const { room, messages, lastReadByOther, call: serverCall, error: roomError, addMessages, poll, reload } = useRoom(appointmentId, token, allowed);
  const consultation = room?.consultation;

  const call = useCall({
    appointmentId,
    token,
    iceServers: room?.iceServers ?? [],
    serverCall,
    myUserId: user?._id,
  });

  const [text, setText] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [showHealth, setShowHealth] = useState(false);
  const listRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const stickToBottomRef = useRef(true);

  // Stay at the newest message unless the person scrolled up to read older ones.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && stickToBottomRef.current) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const onScroll = () => {
    const list = listRef.current;
    if (list) stickToBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  };

  const pickFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNotice("");
    try {
      const prepared = await readFileForUpload(file);
      setAttachment({ ...prepared, previewUrl: file.type.startsWith("image/") ? prepared.data : "", isPdf: file.type === "application/pdf" });
    } catch (fileError) {
      setNotice(fileError.message);
    }
  };

  const send = async (event) => {
    event?.preventDefault();
    const body = text.trim();
    if ((!body && !attachment) || sending) return;
    setSending(true);
    setNotice("");
    try {
      const payload = attachment ? { fileName: attachment.fileName, data: attachment.data, text: body } : { text: body };
      const { message } = await api.post(`/consultations/${appointmentId}/messages`, payload, { token });
      stickToBottomRef.current = true;
      addMessages([message]);
      setText("");
      setAttachment(null);
      poll().catch(() => {});
    } catch (sendError) {
      setNotice(sendError.message);
    } finally {
      setSending(false);
    }
  };

  if (!allowed) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <SignInRequired title="Sign in to join" message="Sign in with the patient or doctor account of this appointment." />
      </main>
    );
  }

  const backLink = user.role === "doctor" ? "/doctor" : "/my-appointments";

  if (consultation?.isInstant && consultation.status === "requested" && consultation.myRole === "patient") {
    return <WaitingForDoctor consultation={consultation} appointmentId={appointmentId} token={token} onCancelled={() => reload().catch(() => {})} />;
  }
  const callBusy = call.phase !== "idle" || (serverCall && serverCall.status !== "ended");

  return (
    <div className="relative flex h-dvh flex-col bg-[#efeae2]">
      <header className="flex items-center gap-3 bg-emerald-800 px-3 py-2.5 text-white shadow sm:px-4">
        <Link to={backLink} aria-label="Back" className="rounded-full p-1.5 hover:bg-white/10"><ArrowLeft size={22} /></Link>
        <Avatar person={consultation?.other} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{consultation?.other?.name ?? "Consultation"}</p>
          <p className="truncate text-xs text-emerald-100">
            {consultation ? `${consultation.other.subtitle} · Appointment ${formatWhen(consultation.scheduledAt)}` : "Loading…"}
          </p>
        </div>
        {consultation?.myRole === "doctor" && ["confirmed", "completed"].includes(consultation.status) && (
          <button type="button" onClick={() => setShowHealth((open) => !open)} aria-label="Patient health" title="Patient health & reports" className="rounded-full p-2.5 hover:bg-white/10">
            <ClipboardList size={21} />
          </button>
        )}
        {consultation?.canCall && (
          <div className="flex items-center gap-1">
            <button type="button" disabled={callBusy} onClick={() => call.startCall("video")} aria-label="Video call" title="Video call" className="rounded-full p-2.5 hover:bg-white/10 disabled:opacity-40">
              <Video size={22} />
            </button>
            <button type="button" disabled={callBusy} onClick={() => call.startCall("audio")} aria-label="Voice call" title="Voice call" className="rounded-full p-2.5 hover:bg-white/10 disabled:opacity-40">
              <Phone size={20} />
            </button>
          </div>
        )}
      </header>

      {showHealth && <PatientHealthPanel appointmentId={appointmentId} token={token} onClose={() => setShowHealth(false)} />}

      {(call.error || notice || roomError) && (
        <div role="alert" className="flex items-start gap-2 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <span className="flex-1">{call.error || notice || roomError}</span>
          <button type="button" aria-label="Dismiss" onClick={() => { call.clearError(); setNotice(""); }}><X size={16} /></button>
        </div>
      )}

      <div ref={listRef} onScroll={onScroll} className="flex-1 overflow-y-auto px-3 py-3 sm:px-[8%]">
        <p className="mx-auto mb-3 flex max-w-md items-center justify-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-900 shadow-sm">
          <Lock size={12} className="shrink-0" /> Only you and {consultation?.myRole === "doctor" ? "your patient" : "your doctor"} can see this chat, photos and documents.
        </p>
        {consultation?.patientNote && (
          <p className="mx-auto mb-3 max-w-md rounded-lg bg-white/90 px-3 py-2 text-center text-xs text-slate-700 shadow-sm">
            Reason for visit: “{consultation.patientNote}”
          </p>
        )}
        <ChatMessages
          messages={messages}
          myRole={consultation?.myRole}
          lastReadByOther={lastReadByOther}
          appointmentId={appointmentId}
          token={token}
          onError={setNotice}
        />
      </div>

      {consultation && !consultation.canChat ? (
        <div className="bg-white px-4 py-4 text-center text-sm text-slate-600">
          <p>{consultation.statusReason || consultation.closedMessage}</p>
          {consultation.myRole === "patient" && ["cancelled", "rejected"].includes(consultation.status) && (
            <Link to="/doctors" className="mt-2 inline-block font-semibold text-emerald-700">Find another doctor</Link>
          )}
        </div>
      ) : (
        <form onSubmit={send} className="bg-[#f0f2f5] px-2 py-2 sm:px-4">
          {attachment && (
            <div className="mb-2 flex items-center gap-3 rounded-xl bg-white p-2 shadow-sm">
              {attachment.previewUrl ? (
                <img src={attachment.previewUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
              ) : (
                <span className="flex h-14 w-12 items-center justify-center rounded bg-red-600 text-xs font-bold text-white">PDF</span>
              )}
              <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">{attachment.fileName}</p>
              <button type="button" aria-label="Remove attachment" onClick={() => setAttachment(null)} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </div>
          )}
          <div className="flex items-end gap-1.5">
            <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Attach photo or document" title="Photo or document" className="rounded-full p-2.5 text-slate-600 hover:bg-slate-200">
              <Paperclip size={22} />
            </button>
            <button type="button" onClick={() => cameraInputRef.current?.click()} aria-label="Take a photo" title="Camera" className="rounded-full p-2.5 text-slate-600 hover:bg-slate-200">
              <Camera size={22} />
            </button>
            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" onChange={pickFile} className="hidden" />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={pickFile} className="hidden" />
            <label htmlFor="chat-message" className="sr-only">Message</label>
            <textarea
              id="chat-message"
              rows={1}
              value={text}
              maxLength={4000}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) send(event);
              }}
              placeholder={attachment ? "Add a caption" : "Type a message"}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl border-0 bg-white px-4 py-2.5 text-sm shadow-sm outline-none focus:ring-2 focus:ring-emerald-200"
            />
            <button type="submit" disabled={sending || (!text.trim() && !attachment)} aria-label="Send" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow hover:bg-emerald-700 disabled:opacity-50">
              <SendHorizontal size={20} />
            </button>
          </div>
        </form>
      )}

      <CallScreen call={call} other={consultation?.other} />
    </div>
  );
};

export default Consultation;
