import { useEffect, useState } from "react";
import { Check, Copy, RefreshCw, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import AssessmentCard from "./AssessmentCard";
import QuickReplies from "./QuickReplies";

const inline = (line) => line.split(/(\*\*[^*]+\*\*)/g).map((part, index) => (
  part.startsWith("**") && part.endsWith("**") ? <strong key={index}>{part.slice(2, -2)}</strong> : <span key={index}>{part}</span>
));

// Light markdown: paragraphs, **bold**, and "- " / "1. " lists.
const RichText = ({ text }) => {
  const blocks = [];
  for (const line of text.split("\n")) {
    const bullet = line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.type === "list") last.items.push(bullet[1]);
      else blocks.push({ type: "list", items: [bullet[1]] });
    } else if (line.trim()) {
      blocks.push({ type: "p", text: line });
    }
  }
  return blocks.map((block, index) => (block.type === "list"
    ? <ul key={index} className="my-2 list-disc space-y-1 pl-5">{block.items.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>
    : <p key={index} className="my-2 first:mt-0 last:mb-0">{inline(block.text)}</p>));
};

// Reveals a new answer word by word, like a chat app typing (skipped in tests and for reduced motion).
const useTypewriter = (text, enabled) => {
  const skip = !enabled || import.meta.env.MODE === "test" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [shown, setShown] = useState(skip ? text.length : 0);
  useEffect(() => {
    if (skip) return undefined;
    const timer = window.setInterval(() => {
      setShown((count) => {
        const next = text.indexOf(" ", count + 4);
        if (next === -1) { window.clearInterval(timer); return text.length; }
        return next;
      });
    }, 30);
    return () => window.clearInterval(timer);
  }, [text, skip]);
  return { text: skip ? text : text.slice(0, shown), done: skip || shown >= text.length };
};

const ActionButton = ({ label, onClick, active, children, disabled }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={`rounded-lg p-1.5 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 ${active ? "text-slate-900" : "text-slate-400"}`}>
    {children}
  </button>
);

const Actions = ({ message, isLast, onFeedback, onRegenerate, busy }) => {
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState("");
  const vote = message.feedback?.helpful;

  const copy = async () => {
    await navigator.clipboard?.writeText(message.text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  const sendDown = async () => {
    await onFeedback(message._id, false, comment);
    setAsking(false);
  };

  return (
    <div className="mt-1">
      <div className="flex items-center gap-0.5">
        <ActionButton label={copied ? "Copied" : "Copy"} onClick={copy}>{copied ? <Check size={16} /> : <Copy size={16} />}</ActionButton>
        <ActionButton label="Helpful" active={vote === true} onClick={() => onFeedback(message._id, true)}><ThumbsUp size={16} fill={vote === true ? "currentColor" : "none"} /></ActionButton>
        <ActionButton label="Not helpful" active={vote === false} onClick={() => setAsking((open) => !open)}><ThumbsDown size={16} fill={vote === false ? "currentColor" : "none"} /></ActionButton>
        {isLast && onRegenerate && <ActionButton label="Regenerate" onClick={onRegenerate} disabled={busy}><RefreshCw size={16} /></ActionButton>}
        {vote !== undefined && vote !== null && <span className="ml-2 text-xs text-slate-400">Shukriya — AI isse seekhta hai.</span>}
      </div>
      {asking && (
        <div className="mt-2 flex max-w-lg gap-2">
          <input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} placeholder="Kya galat tha? (zaroori nahi)" aria-label="What was wrong" className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-sm" />
          <button type="button" onClick={sendDown} aria-label="Send feedback" className="rounded-xl bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white">Bhejein</button>
        </div>
      )}
    </div>
  );
};

const ChatMessage = ({ message, isLast, animate, onFeedback, onRegenerate, onQuickReply, busy }) => {
  const mine = message.role === "user";
  const typed = useTypewriter(message.text, animate && !mine);
  const assessment = message.assessment;
  // The latest question round can be answered with taps instead of typing.
  const quick = !mine && isLast && onQuickReply && assessment?.stage === "gathering"
    && (assessment.checkSymptoms?.length > 0 || assessment.askDuration);

  if (mine) {
    return (
      <li className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-md bg-linear-to-br from-indigo-600 to-violet-600 px-5 py-2.5 text-[15px] leading-7 text-white shadow-sm">{message.text}</div>
      </li>
    );
  }

  return (
    <li className="flex gap-3">
      <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-teal-400 to-indigo-500 text-white shadow-sm"><Sparkles size={17} /></span>
      <div className="min-w-0 flex-1">
        <div className="rounded-3xl rounded-tl-md border border-slate-200/80 bg-white px-5 py-3.5 text-[15px] leading-7 text-slate-800 shadow-sm">
          <RichText text={typed.text} />
          {typed.done && quick && (
            <QuickReplies symptoms={assessment.checkSymptoms} askDuration={assessment.askDuration} onSend={onQuickReply} busy={busy} />
          )}
          {/* Tappable symptoms already ask these questions; other questions are listed. */}
          {typed.done && <AssessmentCard assessment={assessment} showQuestions={!assessment?.checkSymptoms?.length} />}
        </div>
        {typed.done && message._id && onFeedback && <Actions message={message} isLast={isLast} onFeedback={onFeedback} onRegenerate={onRegenerate} busy={busy} />}
      </div>
    </li>
  );
};

export default ChatMessage;
