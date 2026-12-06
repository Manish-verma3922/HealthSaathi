import { useEffect, useRef } from "react";
import { ArrowUp, Loader2 } from "lucide-react";
import VoiceSearchButton from "../../components/VoiceSearchButton";

// The message box: grows with the text, Enter sends, Shift+Enter adds a line. The mic asks by voice.
const Composer = ({ value, onChange, onSend, onVoice, onVoiceStart, busy, autoFocus }) => {
  const ref = useRef(null);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, 200)}px`;
  }, [value]);

  return (
    <form
      onSubmit={(event) => { event.preventDefault(); onSend(); }}
      className="ai-composer flex items-end gap-2 rounded-3xl border border-slate-200 bg-slate-50 p-2 pl-5 transition focus-within:border-indigo-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-50"
    >
      <textarea
        ref={ref}
        rows={1}
        maxLength={2000}
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onSend();
          }
        }}
        placeholder="Apni takleef likhiye — kab se, kitni, aur kya kya ho raha hai…"
        aria-label="Your message"
        className="bare-field max-h-[200px] min-h-[40px] min-w-0 flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 text-slate-900 outline-none placeholder:text-slate-400"
      />
      {onVoice && (
        <VoiceSearchButton
          onResult={onVoice}
          onStart={onVoiceStart}
          label="Ask by voice"
          title="Bol kar poochein (Hindi ya English)"
          tipClassName="bottom-12"
        />
      )}
      <button
        type="submit"
        disabled={busy || !value.trim()}
        aria-label="Send"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-indigo-600 to-violet-600 text-white shadow-sm transition hover:opacity-90 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <ArrowUp size={19} />}
      </button>
    </form>
  );
};

export default Composer;
