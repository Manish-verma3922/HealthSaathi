import { useEffect } from "react";

export const SITE_NAME = "Health Saathi";
export const DEFAULT_TITLE = "Health Saathi – Doctors & Medicines Near You";

// Sets the browser tab title, e.g. "Find a doctor · Health Saathi".
export const useDocumentTitle = (title) => {
  useEffect(() => {
    if (title) document.title = `${title} · ${SITE_NAME}`;
  }, [title]);
};

// Titles for pages whose name does not depend on loaded data.
const ROUTE_TITLES = [
  [/^\/$/, null],
  [/^\/doctors$/, "Find a doctor"],
  [/^\/medicines$/, "Medicines"],
  [/^\/lab-tests$/, "Lab tests"],
  [/^\/ambulance$/, "Ambulance"],
  [/^\/lab-bookings/, "My lab bookings"],
  [/^\/lab\/dashboard$/, "Lab dashboard"],
  [/^\/ambulance\/[^/]+$/, "Track ambulance"],
  [/^\/track\/ambulance\//, "Live ambulance tracking"],
  [/^\/ambulance-partner$/, "Ambulance partner"],
  [/^\/cart$/, "Your cart"],
  [/^\/checkout$/, "Checkout"],
  [/^\/login$/, "Sign in"],
  [/^\/register$/, "Create account"],
  [/^\/forgot-password$/, "Forgot password"],
  [/^\/reset-password$/, "Reset password"],
  [/^\/about$/, "About us"],
  [/^\/ai-assistant$/, "AI Assistant"],
  [/^\/privacy$/, "Privacy Policy"],
  [/^\/terms$/, "Terms of Service"],
  [/^\/contact$/, "Contact us"],
  [/^\/help$/, "Help Center"],
  [/^\/refund-policy$/, "Refund & Cancellation Policy"],
  [/^\/shipping-policy$/, "Delivery & Shipping Policy"],
  [/^\/partners$/, "Partner with us"],
  [/^\/notifications$/, "Notifications"],
  [/^\/profile$/, "My profile"],
  [/^\/my-orders$/, "My orders"],
  [/^\/my-orders\/[^/]+\/track$/, "Track order"],
  [/^\/my-appointments$/, "My appointments"],
  [/^\/health-records$/, "Health records"],
  [/^\/reminders$/, "Medicine reminders"],
  [/^\/vitals$/, "BP & sugar tracker"],
  [/^\/vaccinations$/, "Vaccinations"],
  [/^\/wallet$/, "Wallet & refer"],
  [/^\/rx-requests$/, "Order with prescription"],
  [/^\/home-care$/, "Home care"],
  [/^\/home-care\/partner$/, "Home care visits"],
  [/^\/blood$/, "Blood donors"],
  [/^\/care-plans$/, "Diabetes & BP care plans"],
  [/^\/ayushman-hospitals$/, "Ayushman card hospitals"],
  [/^\/family$/, "My family"],
  [/^\/earnings$/, "Earnings"],
  [/^\/doctor$/, "Doctor dashboard"],
  [/^\/store\/orders$/, "Store orders"],
  [/^\/store\/inventory$/, "Inventory"],
  [/^\/delivery$/, "Deliveries"],
  [/^\/admin$/, "Admin panel"],
  [/^\/admin\/login$/, "Admin sign in"],
  [/^\/consultation\//, "Consultation"],
  [/^\/prescriptions\//, "Order prescribed medicines"],
];

// Title for a path: a string, null for the home page, or undefined when the page sets its own.
export const titleForPath = (pathname) => {
  const match = ROUTE_TITLES.find(([pattern]) => pattern.test(pathname));
  return match ? match[1] : undefined;
};

export const DEFAULT_DESCRIPTION = "Health Saathi: consult doctors online or at the clinic, order medicines from nearby pharmacies, book lab tests, home nursing and ambulances, and find blood donors.";

// Search-result descriptions for the public pages Google shows.
const ROUTE_DESCRIPTIONS = [
  [/^\/doctors$/, "Find verified doctors near you by specialty. Book a clinic visit or an online video consultation and get an e-prescription."],
  [/^\/medicines$/, "Order medicines from licensed pharmacies near you with home delivery. Compare prices and find cheaper medicines with the same salt."],
  [/^\/lab-tests$/, "Book blood tests and full body checkups with home sample collection from NABL and verified labs near you. Reports online."],
  [/^\/home-care$/, "Book a nurse, injection, dressing, physiotherapy or elder care at home. Trained caregivers, pay after the visit."],
  [/^\/ambulance$/, "Book a verified ambulance near you at a fixed fare, with live tracking. In an emergency also call 108."],
  [/^\/blood$/, "Find blood donors near you by blood group, or register as a donor and help someone in an emergency."],
  [/^\/care-plans$/, "Monthly diabetes and blood pressure care plans: doctor follow-ups, lab tests and medicine discounts in one fixed price."],
  [/^\/ayushman-hospitals$/, "Find hospitals near you that accept the Ayushman Bharat (PM-JAY) card for free treatment up to ₹5 lakh."],
  [/^\/partners$/, "Join Health Saathi as a doctor, pharmacy, lab, ambulance, nurse or delivery partner and grow with a healthcare network in your city."],
];

export const descriptionForPath = (pathname) =>
  ROUTE_DESCRIPTIONS.find(([pattern]) => pattern.test(pathname))?.[1] ?? DEFAULT_DESCRIPTION;

// Updates <meta name="description"> (Google reads it after the page renders).
export const setMetaDescription = (text) => {
  if (typeof document === "undefined") return;
  let tag = document.querySelector('meta[name="description"]');
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", "description");
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", text);
};
