import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";

const Recognition = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

// Speak to search ("बुखार की दवा", "Dolo 650") or to ask the assistant. Uses the browser's own speech
// recognition (Chrome, Edge, Android); the button is hidden where it is not available.
const VoiceSearchButton = ({
  onResult, onStart, className = "", lang = "hi-IN", label = "Search by voice",
  title = "Bol kar search karein (Hindi ya English)", tipClassName = "top-11",
}) => {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognition = useRef(null);

  useEffect(() => () => recognition.current?.abort?.(), []);

  if (!Recognition) return null;

  const start = () => {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    setError("");
    const instance = new Recognition();
    instance.lang = lang;
    instance.interimResults = false;
    instance.maxAlternatives = 1;
    instance.onresult = (event) => {
      const text = event.results?.[0]?.[0]?.transcript?.trim();
      if (text) onResult(text);
    };
    instance.onerror = (event) => {
      setError(event.error === "not-allowed" ? "Allow the microphone to use your voice." : "Didn't catch that. Try again.");
    };
    instance.onend = () => setListening(false);
    recognition.current = instance;
    onStart?.();
    setListening(true);
    instance.start();
  };

  return (
    <span className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={start}
        aria-label={listening ? "Stop listening" : label}
        title={title}
        className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${listening ? "animate-pulse bg-red-500 text-white" : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"}`}
      >
        {listening ? <MicOff size={18} /> : <Mic size={18} />}
      </button>
      {(listening || error) && (
        <span role="status" className={`absolute right-0 ${tipClassName} z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-xs text-white shadow`}>
          {listening ? "Listening… boliye" : error}
        </span>
      )}
    </span>
  );
};

export default VoiceSearchButton;
