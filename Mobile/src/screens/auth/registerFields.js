// Registration roles and their profile fields — the same set and order as Frontend/src/Pages/Register.jsx,
// so the backend receives exactly what the website sends.
export const REGISTER_ROLES = [
  { value: "patient", title: "Patient", description: "Manage your health, appointments and orders.", emoji: "👤" },
  { value: "doctor", title: "Doctor", description: "Register as a healthcare professional.", emoji: "👨‍⚕️" },
  { value: "medical_store", title: "Medical Store", description: "Register your store and manage medicines.", emoji: "💊" },
  { value: "delivery_boy", title: "Delivery Partner", description: "Deliver medicines with Health Saathi.", emoji: "🚚" },
  { value: "lab_partner", title: "Diagnostic Lab", description: "Take test bookings with home collection.", emoji: "🧪" },
  { value: "ambulance_provider", title: "Ambulance Provider", description: "Receive nearby ambulance requests.", emoji: "🚑" },
  { value: "home_care_provider", title: "Home Care Partner", description: "Nurse, physio, caregiver or agency doing home visits.", emoji: "🩺" },
];

const GENDERS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

const city = { name: "city", label: "City", required: true, autoCapitalize: "words" };
const state = { name: "state", label: "State", required: true, autoCapitalize: "words" };
const pincode = { name: "pincode", label: "Pincode", required: true, keyboardType: "number-pad", maxLength: 6 };

// type: text (default) | multiline | number | date | chips
export const ROLE_FIELDS = {
  patient: {
    title: "Personal details",
    fields: [
      { name: "dateOfBirth", label: "Date of birth", type: "date", required: true },
      { name: "gender", label: "Gender", type: "chips", options: GENDERS, required: true },
      { name: "address", label: "Address", type: "multiline", required: true },
      city, state, pincode,
    ],
  },
  doctor: {
    title: "Professional details",
    fields: [
      { name: "registrationNumber", label: "Medical registration number", required: true, autoCapitalize: "characters" },
      { name: "specialization", label: "Specialization", required: true, placeholder: "e.g. Cardiologist" },
      { name: "qualification", label: "Qualification", required: true, placeholder: "e.g. MBBS, MD" },
      { name: "experience", label: "Experience (years)", type: "number", required: true },
      { name: "clinicName", label: "Clinic / hospital name", required: true },
      { name: "consultationFee", label: "Consultation fee (₹)", type: "number", required: true },
      { name: "clinicAddress", label: "Clinic / hospital address", type: "multiline", required: true },
    ],
  },
  medical_store: {
    title: "Store details",
    fields: [
      { name: "storeName", label: "Store name", required: true },
      { name: "drugLicenseNumber", label: "Drug license number", required: true, autoCapitalize: "characters" },
      { name: "gstNumber", label: "GST number (optional)", autoCapitalize: "characters" },
      { name: "storeAddress", label: "Store address", type: "multiline", required: true },
      city, state, pincode,
    ],
  },
  lab_partner: {
    title: "Lab details",
    fields: [
      { name: "labName", label: "Lab name", required: true },
      { name: "labLicenseNumber", label: "Lab registration / license number", required: true, autoCapitalize: "characters" },
      { name: "pathologistName", label: "Pathologist name", required: true, autoCapitalize: "words" },
      { name: "nablNumber", label: "NABL certificate number (optional)", autoCapitalize: "characters" },
      { name: "gstNumber", label: "GST number (optional)", autoCapitalize: "characters" },
      { name: "labAddress", label: "Lab address", type: "multiline", required: true },
      city, state, pincode,
    ],
  },
  ambulance_provider: {
    title: "Provider details",
    fields: [
      { name: "providerName", label: "Provider / agency name", required: true },
      {
        name: "providerType",
        label: "Provider type",
        type: "chips",
        required: true,
        options: [
          { value: "individual", label: "Owner-driver" },
          { value: "agency", label: "Agency" },
          { value: "hospital", label: "Hospital" },
        ],
      },
      { name: "registrationNumber", label: "Registration number (optional)", autoCapitalize: "characters" },
      { name: "address", label: "Address", type: "multiline", required: true },
      city, state, pincode,
    ],
  },
  home_care_provider: {
    title: "Partner details",
    fields: [
      { name: "providerName", label: "Your name / agency name", required: true, autoCapitalize: "words" },
      {
        name: "providerType",
        label: "You are",
        type: "chips",
        required: true,
        options: [
          { value: "individual", label: "Nurse / physio / caregiver" },
          { value: "agency", label: "Home care agency" },
        ],
      },
      { name: "qualification", label: "Qualification", required: true, placeholder: "e.g. GNM, B.Sc Nursing, BPT" },
      { name: "experience", label: "Experience (years)", type: "number", required: true },
      { name: "registrationNumber", label: "Council / agency registration number (optional)", autoCapitalize: "characters" },
      {
        name: "categories",
        label: "Visits you can do",
        type: "multichips",
        required: true,
        options: [
          { value: "nursing", label: "Nursing" },
          { value: "physiotherapy", label: "Physiotherapy" },
          { value: "elder_care", label: "Elder care" },
          { value: "mother_baby", label: "Mother & baby" },
          { value: "other", label: "Other" },
        ],
      },
      { name: "address", label: "Address", type: "multiline", required: true },
      city, state, pincode,
    ],
  },
  delivery_boy: {
    title: "Rider details",
    fields: [
      { name: "dateOfBirth", label: "Date of birth", type: "date", required: true },
      { name: "gender", label: "Gender", type: "chips", options: GENDERS, required: true },
      { name: "drivingLicenseNumber", label: "Driving license number", required: true, autoCapitalize: "characters" },
      {
        name: "vehicleType",
        label: "Vehicle",
        type: "chips",
        required: true,
        options: [
          { value: "bike", label: "Bike" },
          { value: "scooter", label: "Scooter" },
          { value: "cycle", label: "Cycle" },
          { value: "other", label: "Other" },
        ],
      },
      { name: "vehicleNumber", label: "Vehicle number", required: true, autoCapitalize: "characters" },
      { name: "address", label: "Address", type: "multiline", required: true },
      city, state, pincode,
    ],
  },
};

// Numbers are sent as numbers, like the website does.
export const NUMBER_FIELDS = ["experience", "consultationFee"];
