import { requireOptionalNativeModule } from "expo";

// Reading the assistant's answers aloud (text-to-speech) with the phone's own voice engine: free, no
// internet needed. Installed apps built before expo-speech was added have no native speech module;
// there `canSpeak` is false and answers simply stay as text (an over-the-air update can't crash them).
const Speech = requireOptionalNativeModule("ExpoSpeech") ? require("expo-speech") : null;

export const canSpeak = Boolean(Speech);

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

// Speaks `text`, replacing anything already being said. onEnd runs when it finishes, is stopped or fails.
export const speak = (text, { onEnd } = {}) => {
  const words = speechText(text);
  if (!Speech || !words) {
    onEnd?.();
    return false;
  }
  Speech.stop();
  Speech.speak(words, { language: speechLanguage(words), rate: 0.95, onDone: onEnd, onStopped: onEnd, onError: onEnd });
  return true;
};

export const stopSpeaking = () => {
  Speech?.stop();
};
