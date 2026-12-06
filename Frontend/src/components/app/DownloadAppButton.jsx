import { Download } from "lucide-react";
import { Link } from "react-router-dom";
import { ANDROID_APK_URL, APP_VERSION } from "../../utils/appDownload";

// Android logo (simple-icons), for the "Download for Android" button.
const AndroidLogo = ({ size = 22 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="M17.523 15.341a1.003 1.003 0 1 1 0-2.006 1.003 1.003 0 0 1 0 2.006m-11.046 0a1.003 1.003 0 1 1 0-2.006 1.003 1.003 0 0 1 0 2.006m11.405-6.02 2.004-3.471a.416.416 0 1 0-.72-.416l-2.03 3.515A12.54 12.54 0 0 0 12 7.896c-1.846 0-3.585.4-5.136 1.053L4.834 5.434a.416.416 0 1 0-.72.416l2.004 3.47C2.668 11.198.351 14.682 0 18.761h24c-.351-4.079-2.668-7.563-6.118-9.44" />
  </svg>
);

// The main download button. Without an APK link yet it opens the app page instead.
const DownloadAppButton = ({ className = "", light = false }) => {
  const style = `group inline-flex items-center gap-3 rounded-2xl px-6 py-3.5 text-left shadow-lg transition hover:-translate-y-0.5 ${
    light ? "bg-[#fff] text-[#0f172a] hover:shadow-xl" : "bg-[#0f172a] text-[#fff] hover:opacity-90"
  } ${className}`;
  const content = (
    <>
      <span className={light ? "text-emerald-600" : "text-emerald-400"}><AndroidLogo /></span>
      <span>
        <span className={`block text-[11px] font-semibold uppercase tracking-wider ${light ? "text-[#64748b]" : "text-[#94a3b8]"}`}>Free download · v{APP_VERSION}</span>
        <span className="block text-base font-bold">Download for Android</span>
      </span>
      <Download size={18} className="ml-2 transition group-hover:translate-y-0.5" />
    </>
  );
  if (!ANDROID_APK_URL) return <Link to="/app" className={style}>{content}</Link>;
  return <a href={ANDROID_APK_URL} download className={style} rel="noopener">{content}</a>;
};

export { AndroidLogo };
export default DownloadAppButton;
