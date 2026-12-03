import { useState } from "react";
import { Languages } from "lucide-react";
import { LANGUAGES, currentLanguage, setLanguage } from "../utils/translate";

// Picks the language for the whole website (translated by Google Translate).
const LanguageSwitcher = ({ className = "" }) => {
  const [language, setValue] = useState(currentLanguage);
  return (
    <label className={`notranslate relative inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-700 hover:border-indigo-300 ${className}`} translate="no">
      <Languages size={17} className="shrink-0 text-indigo-600" aria-hidden="true" />
      <span className="sr-only">Language</span>
      <select
        value={language}
        onChange={(event) => {
          setValue(event.target.value);
          setLanguage(event.target.value);
        }}
        className="cursor-pointer appearance-none bg-transparent pr-1 font-semibold outline-none"
        aria-label="Choose language"
      >
        {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
      </select>
    </label>
  );
};

export default LanguageSwitcher;
