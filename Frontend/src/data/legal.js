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
  // Grievance Officer (required under the IT Rules 2021 and the DPDP Act 2023).
  grievanceOfficerName: "",
  grievanceOfficerEmail: "",
  // City whose courts handle disputes, e.g. "Gorakhpur, Uttar Pradesh".
  jurisdictionCity: "",
  lastUpdated: "24 October 2026",
  // Must match LEGAL_VERSION in Backend/utils/auth.js.
  version: "2026-10-24",
};

export const missingLegalDetails = Object.entries(LEGAL)
  .filter(([, value]) => value === "")
  .map(([key]) => key);
