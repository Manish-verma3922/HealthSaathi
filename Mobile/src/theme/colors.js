// The website's Tailwind palette (Frontend/src/index.css), as exact hex values,
// so the app and the site share one brand.
export const palette = {
  white: "#ffffff",
  black: "#000000",
  slate: {
    50: "#f8fafc", 100: "#f1f5f9", 200: "#e2e8f0", 300: "#cbd5e1", 400: "#94a3b8",
    500: "#64748b", 600: "#475569", 700: "#334155", 800: "#1e293b", 900: "#0f172a", 950: "#020617",
  },
  indigo: { 50: "#eef2ff", 100: "#e0e7ff", 200: "#c7d2fe", 300: "#a5b4fc", 400: "#818cf8", 500: "#6366f1", 600: "#4f46e5", 700: "#4338ca" },
  blue: { 50: "#eff6ff", 100: "#dbeafe", 500: "#3b82f6", 600: "#2563eb", 700: "#1d4ed8" },
  cyan: { 50: "#ecfeff", 300: "#67e8f9", 500: "#06b6d4", 600: "#0891b2" },
  emerald: { 50: "#ecfdf5", 300: "#6ee7b7", 500: "#10b981", 600: "#059669", 700: "#047857" },
  teal: { 500: "#14b8a6", 600: "#0d9488" },
  violet: { 50: "#f5f3ff", 500: "#8b5cf6", 600: "#7c3aed" },
  purple: { 600: "#9333ea" },
  fuchsia: { 600: "#c026d3" },
  pink: { 500: "#ec4899", 600: "#db2777" },
  rose: { 50: "#fff1f2", 500: "#f43f5e", 600: "#e11d48" },
  red: { 50: "#fef2f2", 200: "#fecaca", 500: "#ef4444", 600: "#dc2626", 700: "#b91c1c", 800: "#991b1b" },
  orange: { 500: "#f97316" },
  amber: { 50: "#fffbeb", 200: "#fde68a", 400: "#fbbf24", 500: "#f59e0b", 900: "#78350f" },
};

export const colors = {
  background: palette.slate[50],
  surface: palette.white,
  text: palette.slate[950],
  textMuted: palette.slate[600],
  textSubtle: palette.slate[500],
  border: palette.slate[200],
  borderStrong: palette.slate[300],
  primary: palette.indigo[600],
  primarySoft: palette.indigo[50],
  focus: palette.indigo[500],
  danger: palette.red[600],
  success: palette.emerald[600],
};

// Gradients used on the site: buttons/active tabs and highlighted heading words.
export const gradients = {
  brand: [palette.indigo[600], palette.blue[600], palette.cyan[600]],
  text: [palette.indigo[600], palette.blue[600], palette.cyan[500], palette.emerald[500]],
  textLight: [palette.indigo[300], palette.cyan[300], palette.emerald[300]],
  hero: [palette.slate[950], "#1e1b4b", "#0c4a6e"],
  // Service accents from components/home/ServiceHighlights.jsx.
  blue: [palette.indigo[500], palette.blue[600]],
  indigo: [palette.violet[500], palette.indigo[600]],
  teal: [palette.emerald[500], palette.teal[600]],
  amber: [palette.amber[400], palette.orange[500]],
  emerald: [palette.cyan[500], palette.emerald[500]],
  rose: [palette.pink[500], palette.rose[500]],
  violet: [palette.violet[600], palette.purple[600]],
  red: [palette.red[600], palette.rose[600]],
};

// Each signed-in role gets its own accent, so partners always know which app section they are in.
export const roleThemes = {
  patient: { label: "Patient", gradient: gradients.brand, accent: palette.indigo[600] },
  doctor: { label: "Doctor", gradient: [palette.indigo[600], palette.blue[600]], accent: palette.blue[600] },
  medical_store: { label: "Medical Store", gradient: [palette.emerald[600], palette.teal[600]], accent: palette.emerald[600] },
  delivery_boy: { label: "Delivery Partner", gradient: [palette.amber[500], palette.orange[500]], accent: palette.orange[500] },
  lab_partner: { label: "Diagnostic Lab", gradient: [palette.violet[600], palette.purple[600]], accent: palette.violet[600] },
  ambulance_provider: { label: "Ambulance Provider", gradient: [palette.red[600], palette.rose[500]], accent: palette.red[600] },
  home_care_provider: { label: "Home Care Partner", gradient: [palette.pink[600], palette.rose[500]], accent: palette.pink[600] },
  admin: { label: "Admin", gradient: [palette.slate[800], palette.indigo[700]], accent: palette.slate[800] },
};
