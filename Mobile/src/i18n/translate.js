// Whole-app translation with Google Translate. The person picks a language once (Account →
// Language); every piece of text shown through <AppText> is then translated automatically and
// cached on the phone, so each sentence is fetched from Google only once.
import { Children, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "bn", label: "বাংলা (Bengali)" },
  { code: "mr", label: "मराठी (Marathi)" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
  { code: "ml", label: "മലയാളം (Malayalam)" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { code: "or", label: "ଓଡ଼ିଆ (Odia)" },
  { code: "as", label: "অসমীয়া (Assamese)" },
  { code: "ur", label: "اردو (Urdu)" },
  { code: "ne", label: "नेपाली (Nepali)" },
  { code: "bho", label: "भोजपुरी (Bhojpuri)" },
  { code: "mai", label: "मैथिली (Maithili)" },
];

const LANGUAGE_KEY = "healthSaathi.language";
const CACHE_KEY = (code) => `healthSaathi.translations.${code}`;
const MAX_CACHE = 5000;
const MAX_PARALLEL = 4;
const ENDPOINT = "https://translate.googleapis.com/translate_a/single";

let language = "en";
let version = 0; // bumps whenever a new translation arrives, so text re-renders
const listeners = new Set();
const caches = new Map(); // code → Map(text → translated)
const pending = new Set();
const queue = [];
let running = 0;
let saveTimer = null;
let emitTimer = null;

const emit = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

// Many translations arrive together when a screen opens; re-render once for the batch.
const emitSoon = () => {
  if (emitTimer) return;
  emitTimer = setTimeout(() => {
    emitTimer = null;
    emit();
  }, 120);
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const cacheFor = (code) => {
  if (!caches.has(code)) caches.set(code, new Map());
  return caches.get(code);
};

const scheduleSave = (code) => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const entries = [...cacheFor(code).entries()].slice(-MAX_CACHE);
    AsyncStorage.setItem(CACHE_KEY(code), JSON.stringify(entries)).catch(() => {});
  }, 1500);
};

const loadCache = async (code) => {
  if (code === "en" || caches.has(code)) return;
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(CACHE_KEY(code))) || "[]");
    caches.set(code, new Map(saved));
  } catch {
    caches.set(code, new Map());
  }
};

const fetchTranslation = async (text, code) => {
  const url = `${ENDPOINT}?client=gtx&sl=en&tl=${encodeURIComponent(code)}&dt=t&q=${encodeURIComponent(text)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout?.(10_000) });
  if (!response.ok) throw new Error(`translate ${response.status}`);
  const body = await response.json();
  return (body?.[0] ?? []).map((part) => part?.[0] ?? "").join("") || text;
};

const pump = () => {
  while (running < MAX_PARALLEL && queue.length) {
    const { text, code } = queue.shift();
    running += 1;
    fetchTranslation(text, code)
      .then((translated) => {
        cacheFor(code).set(text, translated);
        scheduleSave(code);
        if (code === language) emitSoon();
      })
      .catch(() => {
        // Offline or rate-limited: keep showing English and try again next time it appears.
      })
      .finally(() => {
        pending.delete(`${code}\u0000${text}`);
        running -= 1;
        pump();
      });
  }
};

// Only real words are translated (not prices, codes, numbers or emoji on their own).
const isTranslatable = (text) => typeof text === "string" && /[A-Za-z]{2,}/.test(text) && text.length <= 2000;

// The translation of `text` into the chosen language, or `text` itself while it is being fetched.
export const translate = (text) => {
  if (language === "en" || !isTranslatable(text)) return text;
  const cache = cacheFor(language);
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  const key = `${language}\u0000${text}`;
  if (!pending.has(key)) {
    pending.add(key);
    queue.push({ text, code: language });
    pump();
  }
  return text;
};

export const getLanguage = () => language;

export const setLanguage = async (code) => {
  const next = LANGUAGES.some((item) => item.code === code) ? code : "en";
  await loadCache(next);
  language = next;
  queue.length = 0;
  AsyncStorage.setItem(LANGUAGE_KEY, next).catch(() => {});
  emit();
};

// Called once at start-up: restores the saved language.
export const initLanguage = async () => {
  try {
    const saved = await AsyncStorage.getItem(LANGUAGE_KEY);
    if (saved && saved !== "en") await setLanguage(saved);
  } catch {
    // English it is.
  }
};

// Re-renders the caller whenever the language changes or new translations arrive.
export const useLanguageVersion = () => useSyncExternalStore(subscribe, () => version, () => version);
export const useLanguage = () => {
  useLanguageVersion();
  return language;
};

// For <Text> children: "Total ₹{n}" style pieces are joined first so the whole sentence
// is translated together; elements inside the text are left as they are.
export const translateChildren = (children) => {
  if (language === "en") return children;
  if (typeof children === "string") return translate(children);
  const parts = Children.toArray(children);
  if (parts.length > 1 && parts.every((part) => typeof part === "string" || typeof part === "number")) {
    return translate(parts.join(""));
  }
  return Array.isArray(children) ? children.map((part) => (typeof part === "string" ? translate(part) : part)) : children;
};
