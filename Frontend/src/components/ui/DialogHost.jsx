import { useEffect, useRef, useState } from "react";
import { AlertTriangle, HelpCircle, Info } from "lucide-react";
import { registerDialogHost } from "./dialog";

const TONES = {
  danger: { icon: AlertTriangle, badge: "bg-red-100 text-red-600", button: "bg-red-600 hover:bg-red-700 focus-visible:ring-red-300" },
  default: { icon: HelpCircle, badge: "bg-indigo-100 text-indigo-600", button: "bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 focus-visible:ring-indigo-300" },
  info: { icon: Info, badge: "bg-sky-100 text-sky-600", button: "bg-slate-900 hover:bg-slate-800 focus-visible:ring-slate-300" },
};

// Words that make a confirm look destructive (red button) unless a tone is given.
const DANGER_WORDS = /\b(delete|remove|block|suspend|cancel|decline|reject|release)\b/i;

// One modal at a time; later requests wait in a queue.
let nextId = 0;

const DialogHost = () => {
  const [queue, setQueue] = useState([]);
  const inputRef = useRef(null);
  const confirmRef = useRef(null);
  const current = queue[0];

  useEffect(() => registerDialogHost((config) => new Promise((resolve) => {
    setQueue((items) => [...items, { ...config, resolve, id: (nextId += 1) }]);
  })), []);

  useEffect(() => {
    if (!current) return;
    // Focus the field (prompt) or the main button so Enter/Escape work right away.
    const target = current.kind === "prompt" ? inputRef.current : confirmRef.current;
    target?.focus();
  }, [current]);

  if (!current) return null;

  const close = (value) => {
    current.resolve(value);
    setQueue((items) => items.slice(1));
  };
  const cancelValue = current.kind === "confirm" ? false : current.kind === "prompt" ? null : undefined;
  const okValue = () => (current.kind === "confirm" ? true : current.kind === "prompt" ? (inputRef.current?.value ?? "") : undefined);
  const toneName = current.tone ?? (current.kind === "alert" ? "info" : DANGER_WORDS.test(`${current.title ?? ""} ${current.message}`) ? "danger" : "default");
  const tone = TONES[toneName];
  const Icon = tone.icon;
  const title = current.title ?? (current.kind === "alert" ? "Please note" : current.kind === "prompt" ? "Add a note" : "Are you sure?");

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/50 p-4 backdrop-blur-sm animate-fade-in [animation-duration:0.2s] sm:items-center"
      onMouseDown={(event) => event.target === event.currentTarget && close(cancelValue)}
      onKeyDown={(event) => event.key === "Escape" && close(cancelValue)}
    >
      <form
        key={current.id}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby="dialog-message"
        onSubmit={(event) => {
          event.preventDefault();
          close(okValue());
        }}
        className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/5 animate-fade-up [animation-duration:0.3s]"
      >
        <div className="flex gap-4 p-6">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone.badge}`}>
            <Icon size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="dialog-title" className="text-lg font-bold text-slate-950">{title}</h2>
            <p id="dialog-message" className="mt-1.5 whitespace-pre-line text-sm leading-6 text-slate-600">{current.message}</p>
            {current.kind === "prompt" && (
              <textarea
                ref={inputRef}
                rows={3}
                defaultValue={current.defaultValue ?? ""}
                placeholder={current.placeholder || "Type here"}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    close(okValue());
                  }
                }}
                className="mt-4 w-full resize-none rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            )}
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
          {current.kind !== "alert" && (
            <button type="button" onClick={() => close(cancelValue)} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              {current.cancelLabel ?? (current.kind === "prompt" ? "Cancel" : "No, go back")}
            </button>
          )}
          <button
            ref={confirmRef}
            type="submit"
            className={`rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm outline-none focus-visible:ring-4 ${tone.button}`}
          >
            {current.confirmLabel ?? (current.kind === "alert" ? "OK" : current.kind === "prompt" ? "Submit" : "Yes, continue")}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DialogHost;
