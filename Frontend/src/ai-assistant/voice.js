// Reading the assistant's answers aloud with the browser's own voices (free, works in Chrome, Edge,
// Safari and Firefox). Where the browser has no speech synthesis, answers simply stay as text.
const synth = typeof window !== "undefined" ? window.speechSynthesis : null;

export const canSpeak = Boolean(synth && typeof window.SpeechSynthesisUtterance === "function");

// Hindi voice for Devanagari, Indian English voice for Hinglish and English (it reads Roman Hindi best).
export const speechLanguage = (text) => (/[ऀ-ॿ]/.test(String(text ?? "")) ? "hi-IN" : "en-IN");

// What is read aloud: the answer without markdown, emoji or links, at a length a listener can follow.
export const speechText = (text, limit = 1500) => {
  const plain = String(text ?? "")
    .replace(/\*\*|__|`|#+\s/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\p{Extended_Pictographic}|️/gu, "")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/(\.\s*){2,}/g, ". ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (plain.length <= limit) return plain;
  const cut = plain.slice(0, limit);
  return cut.slice(0, Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("। ")) + 1) || cut;
};

// The best installed voice for a language: an exact match (hi-IN), else the same language (hi), else none.
const pickVoice = (language) => {
  const voices = synth?.getVoices?.() ?? [];
  const lower = language.toLowerCase();
  return voices.find((voice) => voice.lang?.toLowerCase().replace("_", "-") === lower)
    || voices.find((voice) => voice.lang?.toLowerCase().startsWith(lower.slice(0, 2)))
    || null;
};

// Speaks `text`, replacing anything already being said. onEnd runs when it finishes, is stopped or fails.
export const speak = (text, { onEnd } = {}) => {
  const words = speechText(text);
  if (!canSpeak || !words) {
    onEnd?.();
    return false;
  }
  synth.cancel();
  const utterance = new window.SpeechSynthesisUtterance(words);
  utterance.lang = speechLanguage(words);
  const voice = pickVoice(utterance.lang);
  if (voice) utterance.voice = voice;
  utterance.rate = 0.95;
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd?.();
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  synth.speak(utterance);
  return true;
};

export const stopSpeaking = () => {
  synth?.cancel();
};
