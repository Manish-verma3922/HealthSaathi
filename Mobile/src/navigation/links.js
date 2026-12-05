import { ROLE_HOME } from "./roles";

// Notifications carry website paths (e.g. "/my-orders/123/track"). This maps them to app routes.
const patientLinks = [
  [/^\/my-orders\?refill=([^&]+)/, (m) => `/patient/orders?refill=${m[1]}`],
  [/^\/my-orders\/([^/]+)/, (m) => `/patient/orders/${m[1]}`],
  [/^\/my-orders/, () => "/patient/orders"],
  [/^\/my-appointments/, () => "/patient/appointments"],
  [/^\/consultation\/([^/]+)/, (m) => `/patient/consultation/${m[1]}`],
  [/^\/prescriptions\/([^/]+)\/order/, (m) => `/patient/prescription-order/${m[1]}`],
  [/^\/lab-bookings/, () => "/patient/lab-bookings"],
  [/^\/ambulance\/([^/]+)/, (m) => `/patient/ambulance/${m[1]}`],
  [/^\/ambulance/, () => "/patient/ambulance"],
  [/^\/family/, () => "/patient/family"],
  [/^\/medicines/, () => "/patient/medicines"],
  [/^\/doctors/, () => "/patient/doctors"],
  [/^\/home-care/, () => "/patient/home-care"],
  [/^\/blood\?request=([^&]+)/, (m) => `/patient/blood?request=${m[1]}`],
  [/^\/blood/, () => "/patient/blood"],
  [/^\/care-plans/, () => "/patient/care-plans"],
  [/^\/ayushman-hospitals/, () => "/patient/ayushman-hospitals"],
  [/^\/health-records/, () => "/patient/health-records"],
  [/^\/reminders/, () => "/patient/reminders"],
  [/^\/vitals/, () => "/patient/vitals"],
  [/^\/vaccinations/, () => "/patient/vaccinations"],
  [/^\/wallet/, () => "/patient/wallet"],
  [/^\/rx-requests/, () => "/patient/rx-requests"],
];

const partnerLinks = {
  doctor: [[/^\/consultation\/([^/]+)/, (m) => `/doctor/consultation/${m[1]}`], [/^\/earnings/, () => "/doctor/earnings"]],
  medical_store: [[/^\/store\/inventory/, () => "/store/inventory"], [/^\/earnings/, () => "/store/earnings"]],
  delivery_boy: [[/^\/earnings/, () => "/delivery/earnings"]],
  lab_partner: [[/^\/earnings/, () => "/lab/earnings"]],
  ambulance_provider: [[/^\/earnings/, () => "/ambulance/earnings"]],
  home_care_provider: [[/^\/home-care\/partner/, () => "/homecare"], [/^\/earnings/, () => "/homecare/earnings"]],
  admin: [],
};

export const linkToRoute = (link, role) => {
  if (!link) return null;
  const table = role === "patient" || !role ? patientLinks : partnerLinks[role] ?? [];
  // Partners can be blood donors too; their app section has no blood screen, so the website page opens in-app.
  const section = ROLE_HOME[role];
  if (table !== patientLinks && section && role !== "admin" && /^\/blood/.test(link)) {
    return `${section}/web?path=${encodeURIComponent(link)}&title=${encodeURIComponent("Blood donors")}`;
  }
  for (const [pattern, build] of table) {
    const match = link.match(pattern);
    if (match) return build(match);
  }
  return ROLE_HOME[role] ?? null;
};
