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
