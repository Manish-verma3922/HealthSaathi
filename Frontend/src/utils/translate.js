// Whole-site translation with the free Google Translate website widget.
// The visitor picks a language once; it is remembered (cookie + localStorage) and every page
// is translated automatically, including text that appears later (new orders, chat, etc.).
export const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "bn", label: "বাংলা" },
  { code: "mr", label: "मराठी" },
  { code: "te", label: "తెలుగు" },
  { code: "ta", label: "தமிழ்" },
  { code: "gu", label: "ગુજરાતી" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "ml", label: "മലയാളം" },
  { code: "pa", label: "ਪੰਜਾਬੀ" },
  { code: "or", label: "ଓଡ଼ିଆ" },
  { code: "as", label: "অসমীয়া" },
  { code: "ur", label: "اردو" },
  { code: "ne", label: "नेपाली" },
  { code: "bho", label: "भोजपुरी" },
  { code: "mai", label: "मैथिली" },
];

const STORAGE_KEY = "healthSaathiLanguage";
const SCRIPT_ID = "google-translate-script";
const CODES = LANGUAGES.map((language) => language.code).join(",");

const readCookie = () => {
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
  return match ? decodeURIComponent(match[1]).split("/").pop() : "";
};

export const currentLanguage = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) || readCookie() || "en";
  } catch {
    return readCookie() || "en";
  }
};

// Google reads the "googtrans" cookie (/<from>/<to>) on every page load.
const writeCookie = (code) => {
  const host = window.location.hostname;
  const expires = code === "en" ? "Thu, 01 Jan 1970 00:00:00 GMT" : new Date(Date.now() + 365 * 86_400_000).toUTCString();
  const value = code === "en" ? "" : `/en/${code}`;
  document.cookie = `googtrans=${value}; expires=${expires}; path=/`;
  // Also on the parent domain (www.example.com → .example.com), where Google may have set it.
  if (host.includes(".") && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    document.cookie = `googtrans=${value}; expires=${expires}; path=/; domain=.${host.replace(/^www\./, "")}`;
  }
};

// React changes the page while Google Translate has swapped text nodes for its own elements;
// without this, React can crash with "removeChild/insertBefore: not a child of this node".
const makeDomTolerant = () => {
  if (typeof Node !== "function" || Node.prototype.__healthSaathiPatched) return;
  const { removeChild, insertBefore } = Node.prototype;
  Node.prototype.removeChild = function patchedRemoveChild(child) {
    if (child.parentNode !== this) return child;
    return removeChild.call(this, child);
  };
  Node.prototype.insertBefore = function patchedInsertBefore(node, reference) {
    if (reference && reference.parentNode !== this) return insertBefore.call(this, node, null);
    return insertBefore.call(this, node, reference);
  };
  Node.prototype.__healthSaathiPatched = true;
};

// Loads the widget once. It translates straight away when a language other than English was chosen.
export const initTranslate = () => {
  if (typeof window === "undefined" || import.meta.env.MODE === "test") return;
  if (document.getElementById(SCRIPT_ID)) return;
  makeDomTolerant();
  const language = currentLanguage();
  if (language !== "en") writeCookie(language);
  document.documentElement.lang = language;

  const holder = document.createElement("div");
  holder.id = "google_translate_element";
  holder.setAttribute("aria-hidden", "true");
  document.body.appendChild(holder);
  window.googleTranslateElementInit = () => {
    new window.google.translate.TranslateElement({ pageLanguage: "en", includedLanguages: CODES, autoDisplay: false }, "google_translate_element");
  };
  const script = document.createElement("script");
  script.id = SCRIPT_ID;
  script.async = true;
  script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  document.body.appendChild(script);
};

// Switches the whole site to `code` without reloading when the widget is ready.
export const setLanguage = (code) => {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // The cookie still remembers it.
  }
  writeCookie(code);
  document.documentElement.lang = code;
  const combo = document.querySelector("select.goog-te-combo");
  if (combo && code !== "en") {
    combo.value = code;
    combo.dispatchEvent(new Event("change"));
    return;
  }
  // Back to English (or the widget is still loading): a reload applies the choice everywhere.
  window.location.reload();
};
