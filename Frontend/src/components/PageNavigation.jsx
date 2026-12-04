import { ArrowLeft, HeartPulse, Home } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import LanguageSwitcher from "./LanguageSwitcher";

const PageNavigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const canGoBack = location.key !== "default" && window.history.length > 1;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => (canGoBack ? navigate(-1) : navigate("/"))}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <ArrowLeft size={17} />
          <span>{canGoBack ? "Go back" : "Back to home"}</span>
        </button>

        <Link
          to="/"
          aria-label="Health Saathi home"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-bold text-slate-800 transition hover:bg-blue-50 hover:text-blue-800"
        >
          <HeartPulse size={20} className="text-blue-700" />
          Health Saathi
        </Link>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block"><LanguageSwitcher /></div>
          <Link
            to="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-blue-800 transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <Home size={17} />
            <span className="hidden sm:inline">Home</span>
          </Link>
        </div>
      </div>
    </header>
  );
};

export default PageNavigation;
