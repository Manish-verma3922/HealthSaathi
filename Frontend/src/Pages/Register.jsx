import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PageNavigation from "../components/PageNavigation";
import { useAuth } from "../context/useAuth";
import { toProfileImage } from "../utils/profileImage";
import OtpVerifier from "../components/account/OtpVerifier";
import { api } from "../api/client";
import { readFileForUpload } from "../utils/readFileForUpload";

const PARTNER_ROLES = ["doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];

const HOME_CARE_CATEGORIES = [
  ["nursing", "Nursing (injections, dressing, IV, catheter)"],
  ["physiotherapy", "Physiotherapy"],
  ["elder_care", "Elder care / attendant"],
  ["mother_baby", "Mother & baby care"],
  ["other", "Other home services"],
];

const Register = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [searchParams] = useSearchParams();
  // The Partners page links here with ?role=doctor (or medical_store / delivery_boy).
  const [role, setRole] = useState(() => {
    const requested = searchParams.get("role");
    return ["patient", ...PARTNER_ROLES].includes(requested) ? requested : "";
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Refer & earn: /register?ref=ASHA4821 fills in a friend's code.
  const [referralCode, setReferralCode] = useState(() => (searchParams.get("ref") ?? "").toUpperCase());

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    mobile: "",
    password: "",
    confirmPassword: "",

    // Patient
    dateOfBirth: "",
    gender: "",
    address: "",
    city: "",
    state: "",
    pincode: "",

    // Doctor
    registrationNumber: "",
    specialization: "",
    qualification: "",
    experience: "",
    clinicName: "",
    clinicAddress: "",
    consultationFee: "",

    // Medical Store
    storeName: "",
    drugLicenseNumber: "",
    gstNumber: "",
    storeAddress: "",

    // Lab Partner
    labName: "",
    labLicenseNumber: "",
    nablNumber: "",
    pathologistName: "",
    labAddress: "",

    // Ambulance Provider
    providerName: "",
    providerType: "",

    // Home Care Partner
    careQualification: "",
    careExperience: "",
    careCategories: [],

    // Delivery Boy
    drivingLicenseNumber: "",
    vehicleType: "",
    vehicleNumber: "",
  });

  const [profileImage, setProfileImage] = useState("");
  // Partners' licence file; uploaded right after the account is created so the admin can check it.
  const [licenseFile, setLicenseFile] = useState(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  // Proof from /auth/otp/verify for the current email; cleared when the email changes.
  const [emailProof, setEmailProof] = useState("");
  const [isEmailCheckRequired, setIsEmailCheckRequired] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/auth/otp/config", { signal: controller.signal })
      .then(({ emailRequired }) => {
        if (typeof emailRequired === "boolean") setIsEmailCheckRequired(emailRequired);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [formNotice, setFormNotice] = useState("");
  const [formError, setFormError] = useState("");

  const roles = [
    {
      value: "patient",
      title: "Patient",
      description: "Create an account to manage your health and appointments.",
      icon: "👤",
    },
    {
      value: "doctor",
      title: "Doctor",
      description: "Register as a healthcare professional.",
      icon: "👨‍⚕️",
    },
    {
      value: "medical_store",
      title: "Medical Store",
      description: "Register your medical store and manage medicines.",
      icon: "💊",
    },
    {
      value: "delivery_boy",
      title: "Delivery Partner",
      description: "Join Health Saathi as a delivery partner.",
      icon: "🚚",
    },
    {
      value: "lab_partner",
      title: "Diagnostic Lab",
      description: "List your lab and take test bookings with home collection.",
      icon: "🧪",
    },
    {
      value: "ambulance_provider",
      title: "Ambulance Provider",
      description: "Register your private ambulances and receive nearby requests.",
      icon: "🚑",
    },
    {
      value: "home_care_provider",
      title: "Home Care Partner",
      description: "Nurse, physiotherapist, caregiver or home care agency.",
      icon: "🩺",
    },
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormNotice("");
    setFormError("");

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (name === "email") setEmailProof("");
  };

  const toggleCareCategory = (value) => {
    setFormError("");
    setFormData((prev) => ({
      ...prev,
      careCategories: prev.careCategories.includes(value)
        ? prev.careCategories.filter((item) => item !== value)
        : [...prev.careCategories, value],
    }));
  };

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0];
    setFormError("");
    if (!file) {
      setProfileImage("");
      return;
    }
    try {
      setProfileImage(await toProfileImage(file));
    } catch (error) {
      setProfileImage("");
      setFormError(error.message);
      event.target.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      setFormError("Passwords do not match. Please check both password fields.");
      setFormNotice("");
      return;
    }

    if (isEmailCheckRequired && !emailProof) {
      setFormError("Please verify your email with the OTP first.");
      setFormNotice("");
      return;
    }

    if (!acceptedTerms) {
      setFormError("Please accept the Terms of Service and Privacy Policy to continue.");
      setFormNotice("");
      return;
    }

    if (role === "home_care_provider" && formData.careCategories.length === 0) {
      setFormError("Choose at least one kind of home visit you can do.");
      setFormNotice("");
      return;
    }

    const isPartner = PARTNER_ROLES.includes(role);
    if (isPartner && !licenseFile) {
      setFormError("Please choose your licence document (PDF, JPG or PNG) so our team can approve you.");
      setFormNotice("");
      return;
    }
    // Read the file first so a bad file is reported before the account is created.
    let licensePayload = null;
    if (isPartner) {
      try {
        licensePayload = await readFileForUpload(licenseFile);
      } catch (error) {
        setFormError(error.message);
        setFormNotice("");
        return;
      }
    }

    const commonFields = ["fullName", "email", "mobile", "password"];
    const roleFields = {
      patient: ["dateOfBirth", "gender", "address", "city", "state", "pincode"],
      doctor: [
        "registrationNumber",
        "specialization",
        "qualification",
        "experience",
        "clinicName",
        "clinicAddress",
        "consultationFee",
      ],
      medical_store: [
        "storeName",
        "drugLicenseNumber",
        "gstNumber",
        "storeAddress",
        "city",
        "state",
        "pincode",
      ],
      lab_partner: [
        "labName",
        "labLicenseNumber",
        "nablNumber",
        "gstNumber",
        "pathologistName",
        "labAddress",
        "city",
        "state",
        "pincode",
      ],
      ambulance_provider: [
        "providerName",
        "providerType",
        "registrationNumber",
        "address",
        "city",
        "state",
        "pincode",
      ],
      home_care_provider: [
        "providerName",
        "providerType",
        "registrationNumber",
        "address",
        "city",
        "state",
        "pincode",
      ],
      delivery_boy: [
        "dateOfBirth",
        "gender",
        "address",
        "city",
        "state",
        "pincode",
        "drivingLicenseNumber",
        "vehicleType",
        "vehicleNumber",
      ],
    };
    const profile = Object.fromEntries(
      roleFields[role].map((field) => [field, formData[field]]),
    );
    for (const field of ["experience", "consultationFee"]) {
      if (profile[field] !== undefined) profile[field] = Number(profile[field]);
    }
    if (role === "home_care_provider") {
      profile.qualification = formData.careQualification;
      profile.experience = Number(formData.careExperience) || 0;
      profile.categories = formData.careCategories;
    }

    setFormError("");
    setFormNotice("");
    setIsSubmitting(true);
    try {
      const { token } = await register({
        ...Object.fromEntries(commonFields.map((field) => [field, formData[field]])),
        role,
        profile,
        ...(profileImage ? { profileImage } : {}),
        acceptedTerms: true,
        ...(role === "patient" && referralCode.trim() && { referralCode: referralCode.trim() }),
        ...(emailProof && { verification: { email: emailProof } }),
      });
      if (licensePayload) {
        // The account exists now; if the upload fails the profile page lets them try again.
        const uploaded = await api.post("/auth/me/license", licensePayload, { token })
          .catch(() => api.post("/auth/me/license", licensePayload, { token }))
          .then(() => true, () => false);
        if (!uploaded) {
          navigate("/profile");
          return;
        }
      }
      navigate("/");
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setRole("");
    setEmailProof("");
    setProfileImage("");
    setLicenseFile(null);
    setFormData({
      fullName: "",
      email: "",
      mobile: "",
      password: "",
      confirmPassword: "",
      dateOfBirth: "",
      gender: "",
      address: "",
      city: "",
      state: "",
      pincode: "",
      registrationNumber: "",
      specialization: "",
      qualification: "",
      experience: "",
      clinicName: "",
      clinicAddress: "",
      consultationFee: "",
      storeName: "",
      drugLicenseNumber: "",
      gstNumber: "",
      storeAddress: "",
      drivingLicenseNumber: "",
      vehicleType: "",
      vehicleNumber: "",
      labName: "",
      labLicenseNumber: "",
      nablNumber: "",
      pathologistName: "",
      labAddress: "",
      providerName: "",
      providerType: "",
      careQualification: "",
      careExperience: "",
      careCategories: [],
    });

    setFormNotice("");
    setFormError("");
  };

  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
      <div className="absolute -left-32 top-32 -z-10 h-96 w-96 rounded-full bg-indigo-200/40 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-32 bottom-20 -z-10 h-96 w-96 rounded-full bg-cyan-200/40 blur-3xl animate-blob [animation-delay:-7s]" aria-hidden="true" />
      <PageNavigation />
      <div className="px-4 py-10">
        <div className="mx-auto w-full max-w-4xl animate-fade-up">
        {/* Header */}
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-10 text-center text-white shadow-2xl shadow-indigo-900/20">
          <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-indigo-600/60 via-blue-600/40 to-cyan-500/30" aria-hidden="true" />
          <div className="absolute -left-16 -top-16 -z-10 h-56 w-56 rounded-full bg-pink-500/30 blur-3xl animate-blob" aria-hidden="true" />
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Health Saathi Registration
          </h1>

          <p className="mt-3 text-sm text-white/80">
            Create your account according to your role
          </p>
          <p className="mx-auto mt-5 max-w-2xl rounded-xl border border-amber-300/40 bg-amber-400/15 px-4 py-3 text-sm leading-6 text-amber-50">
            Doctors, pharmacies and delivery partners are reviewed by our team
            (registration, licence and vehicle details) before they can take
            appointments or orders.
          </p>
        </div>

        {/* Role Selection */}
        {!role && (
          <div className="mt-8 rounded-3xl bg-white/90 p-6 shadow-xl shadow-indigo-900/5 ring-1 ring-slate-200 backdrop-blur">
            <h2 className="text-xl font-semibold text-slate-900">
              Who are you?
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Select your role to continue registration.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {roles.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setRole(item.value)}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-900/10 animate-fade-up"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-50 to-cyan-50 text-2xl ring-1 ring-indigo-100 transition duration-500 group-hover:scale-110 group-hover:rotate-6">
                      {item.icon}
                    </div>

                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {item.title}
                      </h3>

                      <p className="mt-1 text-sm leading-5 text-slate-500">
                        {item.description}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Registration Form */}
        {role && (
          <form
            onSubmit={handleSubmit}
            className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
          >
            {formError && (
              <p
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                {formError}
              </p>
            )}
            {formNotice && (
              <p
                role="status"
                className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900"
              >
                {formNotice}
              </p>
            )}

            {/* Selected Role */}
            <div className="mb-8 flex items-center justify-between rounded-xl bg-blue-50 px-4 py-3">
              <div>
                <p className="text-xs text-blue-600">Registering as</p>

                <p className="font-semibold text-blue-800">
                  {roles.find((item) => item.value === role)?.title}
                </p>
              </div>

              <button
                type="button"
                onClick={resetForm}
                className="text-sm font-semibold text-blue-600 hover:text-blue-800"
              >
                Change Role
              </button>
            </div>

            {/* ================= COMMON DETAILS ================= */}

            <h2 className="text-xl font-semibold text-slate-900">
              Basic Information
            </h2>

            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {/* Full Name */}
              <div>
                <label htmlFor="fullName" className="mb-2 block text-sm font-medium text-slate-700">
                  Full Name
                </label>

                <input
                  type="text"
                  id="fullName"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  required
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Email */}
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">
                  Email Address
                </label>

                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                  required
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                {isEmailCheckRequired && (
                  <OtpVerifier email={formData.email} isVerified={Boolean(emailProof)} onVerified={setEmailProof} />
                )}
              </div>

              {/* Mobile */}
              <div>
                <label htmlFor="mobile" className="mb-2 block text-sm font-medium text-slate-700">
                  Mobile Number
                </label>

                <input
                  type="tel"
                  id="mobile"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  placeholder="Enter mobile number"
                  required
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Password */}
              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">
                  Password
                </label>

                <input
                  type="password"
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Create password"
                  required
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Confirm Password */}
              <div>
                <label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium text-slate-700">
                  Confirm Password
                </label>

                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Confirm password"
                  required
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* ================= PATIENT ================= */}

            {role === "patient" && (
              <div className="mt-10">
                <h2 className="text-xl font-semibold text-slate-900">
                  Patient Information
                </h2>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  {/* DOB */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Date of Birth
                    </label>

                    <input
                      type="date"
                      name="dateOfBirth"
                      value={formData.dateOfBirth}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  {/* Gender */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Gender
                    </label>

                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  {/* Address */}
                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Address
                    </label>

                    <textarea
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      placeholder="Enter your address"
                      rows="3"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <LocationFields
                    formData={formData}
                    handleChange={handleChange}
                  />
                </div>
              </div>
            )}

            {/* ================= DOCTOR ================= */}

            {role === "doctor" && (
              <div className="mt-10">
                <h2 className="text-xl font-semibold text-slate-900">
                  Doctor Information
                </h2>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  {/* Registration Number */}
                  <InputField
                    label="Medical Registration Number"
                    name="registrationNumber"
                    value={formData.registrationNumber}
                    onChange={handleChange}
                    placeholder="Enter registration number"
                    required
                  />

                  {/* Specialization */}
                  <InputField
                    label="Specialization"
                    name="specialization"
                    value={formData.specialization}
                    onChange={handleChange}
                    placeholder="e.g. Cardiologist"
                    required
                  />

                  {/* Qualification */}
                  <InputField
                    label="Qualification"
                    name="qualification"
                    value={formData.qualification}
                    onChange={handleChange}
                    placeholder="e.g. MBBS, MD"
                    required
                  />

                  {/* Experience */}
                  <InputField
                    label="Experience"
                    name="experience"
                    value={formData.experience}
                    onChange={handleChange}
                    placeholder="Years of experience"
                    required
                  />

                  {/* Clinic Name */}
                  <InputField
                    label="Clinic / Hospital Name"
                    name="clinicName"
                    value={formData.clinicName}
                    onChange={handleChange}
                    placeholder="Enter clinic or hospital name"
                    required
                  />

                  {/* Consultation Fee */}
                  <InputField
                    label="Consultation Fee"
                    name="consultationFee"
                    value={formData.consultationFee}
                    onChange={handleChange}
                    placeholder="Enter consultation fee"
                    required
                  />

                  {/* Clinic Address */}
                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Clinic / Hospital Address
                    </label>

                    <textarea
                      name="clinicAddress"
                      value={formData.clinicAddress}
                      onChange={handleChange}
                      placeholder="Enter clinic or hospital address"
                      rows="3"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <DocumentUpload
                  label="Medical Registration Certificate"
                  file={licenseFile}
                  onChange={setLicenseFile}
                />
              </div>
            )}

            {/* ================= MEDICAL STORE ================= */}

            {role === "medical_store" && (
              <div className="mt-10">
                <h2 className="text-xl font-semibold text-slate-900">
                  Medical Store Information
                </h2>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <InputField
                    label="Store Name"
                    name="storeName"
                    value={formData.storeName}
                    onChange={handleChange}
                    placeholder="Enter medical store name"
                    required
                  />

                  <InputField
                    label="Drug License Number"
                    name="drugLicenseNumber"
                    value={formData.drugLicenseNumber}
                    onChange={handleChange}
                    placeholder="Enter drug license number"
                    required
                  />

                  <InputField
                    label="GST Number"
                    name="gstNumber"
                    value={formData.gstNumber}
                    onChange={handleChange}
                    placeholder="Enter GST number"
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Store Address
                    </label>

                    <textarea
                      name="storeAddress"
                      value={formData.storeAddress}
                      onChange={handleChange}
                      placeholder="Enter store address"
                      rows="3"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <LocationFields
                    formData={formData}
                    handleChange={handleChange}
                  />
                </div>

                <DocumentUpload
                  label="Drug License Document"
                  file={licenseFile}
                  onChange={setLicenseFile}
                />
              </div>
            )}

            {/* ================= DIAGNOSTIC LAB ================= */}

            {role === "lab_partner" && (
              <div className="mt-10">
                <h2 className="text-xl font-semibold text-slate-900">
                  Diagnostic Lab Information
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Our team checks your lab registration before patients can book you.
                </p>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <InputField
                    label="Lab Name"
                    name="labName"
                    value={formData.labName}
                    onChange={handleChange}
                    placeholder="Enter lab or pathology centre name"
                    required
                  />

                  <InputField
                    label="Lab Registration / License Number"
                    name="labLicenseNumber"
                    value={formData.labLicenseNumber}
                    onChange={handleChange}
                    placeholder="Clinical establishment registration number"
                    required
                  />

                  <InputField
                    label="Pathologist Name"
                    name="pathologistName"
                    value={formData.pathologistName}
                    onChange={handleChange}
                    placeholder="Doctor who signs the reports, e.g. Dr. A. Gupta, MD"
                    required
                  />

                  <InputField
                    label="NABL Certificate Number"
                    name="nablNumber"
                    value={formData.nablNumber}
                    onChange={handleChange}
                    placeholder="If your lab is NABL accredited"
                  />

                  <InputField
                    label="GST Number"
                    name="gstNumber"
                    value={formData.gstNumber}
                    onChange={handleChange}
                    placeholder="Enter GST number"
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Lab Address
                    </label>

                    <textarea
                      name="labAddress"
                      value={formData.labAddress}
                      onChange={handleChange}
                      placeholder="Enter lab address"
                      rows="3"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <LocationFields
                    formData={formData}
                    handleChange={handleChange}
                  />
                </div>

                <DocumentUpload
                  label="Lab Registration Certificate"
                  file={licenseFile}
                  onChange={setLicenseFile}
                />
              </div>
            )}

            {/* ================= AMBULANCE PROVIDER ================= */}

            {role === "ambulance_provider" && (
              <div className="mt-10">
                <h2 className="text-xl font-semibold text-slate-900">
                  Ambulance Provider Information
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  After sign-up, add each ambulance with its RC, insurance, fitness certificate and the driver's licence,
                  police verification and photo. Our team checks every document before an ambulance can take patients.
                </p>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <InputField
                    label="Provider / Agency Name"
                    name="providerName"
                    value={formData.providerName}
                    onChange={handleChange}
                    placeholder="e.g. Jeevan Rakshak Ambulance Service"
                    required
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Provider Type
                    </label>
                    <select
                      name="providerType"
                      value={formData.providerType}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="">Select provider type</option>
                      <option value="individual">Individual owner-driver</option>
                      <option value="agency">Ambulance agency</option>
                      <option value="hospital">Hospital</option>
                    </select>
                  </div>

                  <InputField
                    label="Registration Number"
                    name="registrationNumber"
                    value={formData.registrationNumber}
                    onChange={handleChange}
                    placeholder="Agency or hospital registration (if any)"
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Office Address
                    </label>
                    <textarea
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      placeholder="Where your ambulances are based"
                      rows="3"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <LocationFields
                    formData={formData}
                    handleChange={handleChange}
                  />
                </div>

                <DocumentUpload
                  label="Ambulance / Agency Registration Certificate"
                  file={licenseFile}
                  onChange={setLicenseFile}
                />
              </div>
            )}

            {/* ================= HOME CARE PARTNER ================= */}

            {role === "home_care_provider" && (
              <div className="mt-10">
                <h2 className="text-xl font-semibold text-slate-900">
                  Home Care Partner Information
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Our team checks your certificate and then assigns home visits near you. You see each visit,
                  the patient's address and phone in your Home Care dashboard.
                </p>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <InputField
                    label="Your Name / Agency Name"
                    name="providerName"
                    value={formData.providerName}
                    onChange={handleChange}
                    placeholder="e.g. Rekha Singh or Seva Home Nursing"
                    required
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Partner Type
                    </label>
                    <select
                      name="providerType"
                      value={formData.providerType}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="">Select partner type</option>
                      <option value="individual">Individual (nurse / physio / caregiver)</option>
                      <option value="agency">Home care agency</option>
                    </select>
                  </div>

                  <InputField
                    label="Qualification"
                    name="careQualification"
                    value={formData.careQualification}
                    onChange={handleChange}
                    placeholder="e.g. GNM, ANM, B.Sc Nursing, BPT"
                    required
                  />

                  <InputField
                    label="Experience (Years)"
                    name="careExperience"
                    value={formData.careExperience}
                    onChange={handleChange}
                    placeholder="Years of experience"
                    required
                  />

                  <InputField
                    label="Council / Agency Registration Number"
                    name="registrationNumber"
                    value={formData.registrationNumber}
                    onChange={handleChange}
                    placeholder="Nursing / physiotherapy council number (if any)"
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Address
                    </label>
                    <textarea
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      placeholder="Where you live or your agency office"
                      rows="3"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <LocationFields
                    formData={formData}
                    handleChange={handleChange}
                  />

                  <fieldset className="md:col-span-2">
                    <legend className="mb-2 block text-sm font-medium text-slate-700">
                      Services You Provide
                    </legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {HOME_CARE_CATEGORIES.map(([value, label]) => (
                        <label key={value} className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={formData.careCategories.includes(value)}
                            onChange={() => toggleCareCategory(value)}
                            className="h-4 w-4 accent-blue-600"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>

                <DocumentUpload
                  label="Nursing / Physiotherapy Council Certificate or Agency Registration"
                  file={licenseFile}
                  onChange={setLicenseFile}
                />
              </div>
            )}

            {/* ================= DELIVERY PARTNER ================= */}

            {role === "delivery_boy" && (
              <div className="mt-10">
                <h2 className="text-xl font-semibold text-slate-900">
                  Delivery Partner Information
                </h2>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Date of Birth
                    </label>

                    <input
                      type="date"
                      name="dateOfBirth"
                      value={formData.dateOfBirth}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Gender
                    </label>

                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <InputField
                    label="Driving License Number"
                    name="drivingLicenseNumber"
                    value={formData.drivingLicenseNumber}
                    onChange={handleChange}
                    placeholder="Enter driving license number"
                    required
                  />

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Vehicle Type
                    </label>

                    <select
                      name="vehicleType"
                      value={formData.vehicleType}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="">Select Vehicle</option>
                      <option value="bike">Bike</option>
                      <option value="scooter">Scooter</option>
                      <option value="cycle">Cycle</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <InputField
                    label="Vehicle Number"
                    name="vehicleNumber"
                    value={formData.vehicleNumber}
                    onChange={handleChange}
                    placeholder="e.g. UP32AB1234"
                    required
                  />

                  <div className="md:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Address
                    </label>

                    <textarea
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      placeholder="Enter your address"
                      rows="3"
                      required
                      className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>

                  <LocationFields
                    formData={formData}
                    handleChange={handleChange}
                  />
                </div>

                <DocumentUpload
                  label="Driving License"
                  file={licenseFile}
                  onChange={setLicenseFile}
                />
              </div>
            )}

            {/* ================= PROFILE IMAGE ================= */}

            <div className="mt-10">
              <label htmlFor="profilePhoto" className="mb-2 block text-sm font-medium text-slate-700">
                Profile Photo <span className="font-normal text-slate-500">(optional)</span>
              </label>

              <div className="flex items-center gap-4">
                {profileImage && (
                  <img
                    src={profileImage}
                    alt="Selected profile"
                    className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-blue-100"
                  />
                )}
                <input
                  id="profilePhoto"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
                />
              </div>
            </div>

            {role === "patient" && (
              <label className="mt-6 block text-sm font-semibold text-slate-700">
                Referral code <span className="font-normal text-slate-500">(optional, from a friend)</span>
                <input
                  value={referralCode}
                  onChange={(event) => setReferralCode(event.target.value.toUpperCase())}
                  placeholder="e.g. ASHA4821"
                  maxLength={10}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm uppercase"
                />
              </label>
            )}

            {/* ================= TERMS ================= */}

            <label className="mt-8 flex items-start gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => {
                  setAcceptedTerms(event.target.checked);
                  setFormError("");
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
              />
              <span>
                I am 18 or older and I agree to the{" "}
                <Link to="/terms" target="_blank" className="font-semibold text-blue-700 underline">Terms of Service</Link>
                {" "}and{" "}
                <Link to="/privacy" target="_blank" className="font-semibold text-blue-700 underline">Privacy Policy</Link>
                , including the use of my health information to provide the service.
              </span>
            </label>

            {/* ================= SUBMIT ================= */}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-8 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
            >
              {isSubmitting ? "Creating account..." : "Create Account"}
            </button>
          </form>
        )}

        {/* Login */}
        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-blue-600 hover:text-blue-700"
          >
            Login
          </Link>
        </p>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   INPUT FIELD COMPONENT
========================================================= */

const InputField = ({
  label,
  name,
  value,
  onChange,
  placeholder,
  required = false,
}) => {
  return (
    <div>
      <label htmlFor={name} className="mb-2 block text-sm font-medium text-slate-700">
        {label}
      </label>

      <input
        id={name}
        type="text"
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />
    </div>
  );
};

/* =========================================================
   LOCATION FIELDS
========================================================= */

const LocationFields = ({ formData, handleChange }) => {
  return (
    <>
      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700">
          City
        </label>

        <input
          type="text"
          name="city"
          value={formData.city}
          onChange={handleChange}
          placeholder="Enter city"
          required
          className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700">
          State
        </label>

        <input
          type="text"
          name="state"
          value={formData.state}
          onChange={handleChange}
          placeholder="Enter state"
          required
          className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-slate-700">
          Pincode
        </label>

        <input
          type="text"
          name="pincode"
          value={formData.pincode}
          onChange={handleChange}
          placeholder="Enter pincode"
          required
          className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>
    </>
  );
};

/* =========================================================
   DOCUMENT UPLOAD
========================================================= */

const DocumentUpload = ({ label, file, onChange }) => {
  return (
    <div className="mt-6">
      <label htmlFor="licenseDocument" className="mb-2 block text-sm font-medium text-slate-700">
        {label} <span className="font-normal text-slate-500">(PDF, JPG or PNG, up to 5 MB)</span>
      </label>

      <input
        id="licenseDocument"
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
      />
      {file && <p className="mt-1 text-xs text-emerald-700">Selected: {file.name}</p>}
    </div>
  );
};

export default Register;
