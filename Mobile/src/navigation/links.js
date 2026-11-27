import { ROLE_HOME } from "./roles";

// Notifications carry website paths (e.g. "/my-orders/123/track"). This maps them to app routes.
const patientLinks = [
  [/^\/my-orders\/([^/]+)/, (m) => `/patient/orders/${m[1]}`],
  [/^\/my-orders/, () => "/patient/orders"],
  [/^\/my-appointments/, () => "/patient/appointments"],
  [/^\/consultation\/([^/]+)/, (m) => `/patient/consultation/${m[1]}`],
  [/^\/lab-bookings/, () => "/patient/lab-bookings"],
  [/^\/ambulance\/([^/]+)/, (m) => `/patient/ambulance/${m[1]}`],
  [/^\/ambulance/, () => "/patient/ambulance"],
  [/^\/family/, () => "/patient/family"],
  [/^\/medicines/, () => "/patient/medicines"],
  [/^\/doctors/, () => "/patient/doctors"],
];

const partnerLinks = {
  doctor: [[/^\/consultation\/([^/]+)/, (m) => `/doctor/consultation/${m[1]}`], [/^\/earnings/, () => "/doctor/earnings"]],
  medical_store: [[/^\/store\/inventory/, () => "/store/inventory"], [/^\/earnings/, () => "/store/earnings"]],
  delivery_boy: [[/^\/earnings/, () => "/delivery/earnings"]],
  lab_partner: [[/^\/earnings/, () => "/lab/earnings"]],
  ambulance_provider: [[/^\/earnings/, () => "/ambulance/earnings"]],
  admin: [],
};

export const linkToRoute = (link, role) => {
  if (!link) return null;
  const table = role === "patient" || !role ? patientLinks : partnerLinks[role] ?? [];
  for (const [pattern, build] of table) {
    const match = link.match(pattern);
    if (match) return build(match);
  }
  return ROLE_HOME[role] ?? null;
};
