import { useEffect, useState } from "react";
import { Check, CheckCheck, FileText, Phone, PhoneMissed, Video } from "lucide-react";
import { API_BASE_URL } from "../../api/client";
import { openProtectedFile } from "../../utils/openProtectedFile";

const imageCache = new Map();

// Chat photos need the sign-in token, so they are fetched and shown from a local blob URL.
const ProtectedImage = ({ path, token, alt, onOpen }) => {
  const [src, setSrc] = useState(() => imageCache.get(path) ?? "");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (imageCache.has(path)) return undefined;
    let cancelled = false;
    fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error("failed"))))
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        imageCache.set(path, url);
        if (!cancelled) setSrc(url);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [path, token]);

  if (failed) return <p className="p-3 text-xs text-slate-500">Photo could not be loaded.</p>;
  if (!src) return <div className="h-48 w-56 animate-pulse rounded-lg bg-slate-200" />;
  return (
    <button type="button" onClick={onOpen} className="block">
      <img src={src} alt={alt} className="max-h-72 w-full max-w-64 rounded-lg object-cover" />
    </button>
  );
};

const formatTime = (value) =>
  new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

const formatDay = (value) => {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
};

const formatSize = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

const Ticks = ({ read }) => (read
  ? <CheckCheck size={15} className="text-sky-500" aria-label="Read" />
  : <Check size={15} className="text-slate-400" aria-label="Sent" />);

// WhatsApp-style message list: my messages on the right in green, theirs on the left in white.
const ChatMessages = ({ messages, myRole, lastReadByOther, appointmentId, token, onError }) => {
  const filePath = (message) => `/consultations/${appointmentId}/files/${message._id}`;
  const open = (message) => openProtectedFile(filePath(message), token).catch((error) => onError(error.message));
  return (
    <ol className="space-y-1.5">
      {messages.map((message, index) => {
        const day = formatDay(message.createdAt);
        const showDay = index === 0 || day !== formatDay(messages[index - 1].createdAt);
        const mine = message.senderRole === myRole;
        const read = Boolean(lastReadByOther) && message._id <= lastReadByOther;

        return (
          <li key={message._id}>
            {showDay && (
              <p className="my-3 text-center">
                <span className="rounded-lg bg-white/90 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">{day}</span>
              </p>
            )}
            {message.kind === "call" ? (
              <p className="my-2 text-center">
                <span className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium shadow-sm ${message.text.startsWith("Missed") ? "bg-red-50 text-red-700" : "bg-white/90 text-slate-700"}`}>
                  {message.text.startsWith("Missed") ? <PhoneMissed size={14} /> : message.text.startsWith("Video") ? <Video size={14} /> : <Phone size={14} />}
                  {message.text} · {formatTime(message.createdAt)}
                </span>
              </p>
            ) : (
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`relative max-w-[80%] rounded-xl px-2.5 py-1.5 text-sm shadow-sm sm:max-w-[65%] ${mine ? "rounded-tr-sm bg-[#d9fdd3] text-slate-900" : "rounded-tl-sm bg-white text-slate-900"}`}>
                  {message.kind === "file" && message.file?.mimeType?.startsWith("image/") && (
                    <div className="mb-1 overflow-hidden rounded-lg">
                      <ProtectedImage path={filePath(message)} token={token} alt={message.file.fileName} onOpen={() => open(message)} />
                    </div>
                  )}
                  {message.kind === "file" && message.file?.mimeType === "application/pdf" && (
                    <button type="button" onClick={() => open(message)} className={`mb-1 flex w-60 max-w-full items-center gap-3 rounded-lg p-2 text-left ${mine ? "bg-[#c6efc0]" : "bg-slate-100"}`}>
                      <span className="flex h-10 w-9 shrink-0 items-center justify-center rounded bg-red-600 text-[10px] font-bold text-white">PDF</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{message.file.fileName}</span>
                        <span className="flex items-center gap-1 text-xs text-slate-500"><FileText size={12} /> {formatSize(message.file.size)}</span>
                      </span>
                    </button>
                  )}
                  {message.text && <p className="whitespace-pre-wrap break-words pr-14">{message.text}</p>}
                  <span className={`flex items-center justify-end gap-1 text-[11px] text-slate-500 ${message.text ? "-mt-3.5" : ""}`}>
                    {formatTime(message.createdAt)}
                    {mine && <Ticks read={read} />}
                  </span>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default ChatMessages;
