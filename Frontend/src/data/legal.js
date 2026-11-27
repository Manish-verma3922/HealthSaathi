// Business details shown in the Privacy Policy and Terms of Service.
// Fill in the empty values before launch; until then both pages show a "draft" notice.
// Have a lawyer review both documents before going live.
export const LEGAL = {
  appName: "Health Saathi",
  // Registered company / firm name, e.g. "Health Saathi Technologies Private Limited".
  companyName: "",
  // Registered office address.
  address: "",
  // Support email shown to users.
  contactEmail: "",
  // Support phone / WhatsApp number shown on the Contact page.
  supportPhone: "",
  // Grievance Officer (required under the IT Rules 2021 and the DPDP Act 2023).
  grievanceOfficerName: "",
  grievanceOfficerEmail: "",
  // City whose courts handle disputes, e.g. "Gorakhpur, Uttar Pradesh".
  jurisdictionCity: "",
  lastUpdated: "1 November 2026",
  // Must match LEGAL_VERSION in Backend/utils/auth.js.
  version: "2026-11-01",
};

// When the support team answers (shown on the Contact page).
export const SUPPORT_HOURS = "Monday to Saturday, 9 am – 8 pm";

export const missingLegalDetails = Object.entries(LEGAL)
  .filter(([, value]) => value === "")
  .map(([key]) => key);
