import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { isDarkNow, saveTheme, watchSystemTheme } from "../utils/theme";

// Sun / moon button in the Navbar that switches between light and dark mode.
const ThemeToggle = ({ className = "" }) => {
  const [dark, setDark] = useState(() => (typeof document !== "undefined" ? isDarkNow() : false));
  useEffect(() => watchSystemTheme(setDark), []);

  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={() => setDark(saveTheme(dark ? "light" : "dark"))}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={`flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-indigo-700 ${className}`}
    >
      <Icon size={19} className="transition-transform duration-500 hover:rotate-45" />
    </button>
  );
};

export default ThemeToggle;
