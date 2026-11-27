import { useState } from "react";
import { Check, Send } from "lucide-react";

// "How long" choices, written so the assistant can read the number of days.
const DURATIONS = [
  { label: "Aaj se", text: "1 din se" },
  { label: "2–3 din", text: "3 din se" },
  { label: "4–7 din", text: "6 din se" },
  { label: "1 hafte se zyada", text: "2 hafte se" },
];

const chip = (active) => `inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${
  active ? "bg-indigo-600 text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-indigo-300 hover:bg-indigo-50"
}`;

// Tap-to-answer card under the assistant's questions: tick the symptoms you also have and
// pick how long it has lasted, then send it as one message.
const QuickReplies = ({ symptoms = [], askDuration = false, onSend, busy }) => {
  const [picked, setPicked] = useState([]);
  const [none, setNone] = useState(false);
  const [duration, setDuration] = useState(null);

  const toggle = (symptom) => {
    setNone(false);
    setPicked((list) => (list.includes(symptom) ? list.filter((item) => item !== symptom) : [...list, symptom]));
  };

  // Only the symptoms the patient has are sent, so "nahi" answers can't be mistaken for symptoms.
  const message = [
    picked.length ? `Ye bhi hai: ${picked.join(", ")}.` : none ? "Inme se aur kuch nahi hai." : "",
    duration ? `${duration.text}.` : "",
  ].filter(Boolean).join(" ");

  return (
    <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
      {symptoms.length > 0 && (
        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">Inme se kya kya aur ho raha hai?</legend>
          <p className="text-xs text-slate-500">Jo hai us par tap karein</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {symptoms.map((symptom) => {
              const active = picked.includes(symptom);
              return (
                <button key={symptom} type="button" aria-pressed={active} onClick={() => toggle(symptom)} className={chip(active)}>
                  {active && <Check size={14} />} {symptom}
                </button>
              );
            })}
            <button type="button" aria-pressed={none} onClick={() => { setPicked([]); setNone((value) => !value); }} className={chip(none)}>
              {none && <Check size={14} />} Inme se kuch nahi
            </button>
          </div>
        </fieldset>
      )}

      {askDuration && (
        <fieldset className={symptoms.length ? "mt-4" : ""}>
          <legend className="text-sm font-semibold text-slate-900">Kab se ho raha hai?</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {DURATIONS.map((item) => (
              <button key={item.label} type="button" aria-pressed={duration === item} onClick={() => setDuration(duration === item ? null : item)} className={chip(duration === item)}>
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!message || busy}
          onClick={() => onSend(message)}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:bg-slate-300"
        >
          <Send size={15} /> Jawab bhejein
        </button>
        <span className="text-xs text-slate-500">Ya neeche apne shabdon mein likhein</span>
      </div>
    </div>
  );
};

export default QuickReplies;
