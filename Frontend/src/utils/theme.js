// Light / dark theme. The choice is saved per browser; with no choice the phone/PC setting is followed.
// index.html applies it before the first paint so there is no white flash.
const KEY = "hs-theme";
const media = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null);

export const getSavedTheme = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const isDarkNow = () => document.documentElement.classList.contains("dark");

export const applyTheme = (theme) => {
  const dark = theme === "dark" || (theme !== "light" && Boolean(media()?.matches));
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1120" : "#4f46e5");
  return dark;
};

export const saveTheme = (theme) => {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the choice just isn't remembered.
  }
  return applyTheme(theme);
};

// Follow the system setting while the person hasn't picked one.
export const watchSystemTheme = (onChange) => {
  const query = media();
  if (!query) return () => {};
  const listener = () => {
    if (!getSavedTheme()) onChange(applyTheme(null));
  };
  query.addEventListener?.("change", listener);
  return () => query.removeEventListener?.("change", listener);
};
