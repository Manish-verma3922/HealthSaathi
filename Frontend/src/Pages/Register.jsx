import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageNavigation from "../components/PageNavigation";
import { useAuth } from "../context/useAuth";
import { toProfileImage } from "../utils/profileImage";
import OtpVerifier from "../components/account/OtpVerifier";
import { api } from "../api/client";

const Register = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [role, setRole] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    // Delivery Boy
    drivingLicenseNumber: "",
    vehicleType: "",
    vehicleNumber: "",
  });

  const [profileImage, setProfileImage] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  // Proofs from /auth/otp/verify, keyed by channel; cleared when the field changes.
  const [verification, setVerification] = useState({ email: "", mobile: "" });
  const [requiredChannels, setRequiredChannels] = useState(["email", "mobile"]);
  const [mobileProvider, setMobileProvider] = useState("server");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/auth/otp/config", { signal: controller.signal })
      .then(({ required, mobileProvider: provider }) => {
        if (Array.isArray(required)) setRequiredChannels(required);
        if (provider === "firebase") setMobileProvider("firebase");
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
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormNotice("");
    setFormError("");

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (name === "email" || name === "mobile") {
      setVerification((current) => ({ ...current, [name]: "" }));
    }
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

    const unverified = requiredChannels.filter((channel) => !verification[channel]);
    if (unverified.length) {
      setFormError(`Please verify your ${unverified.map((channel) => (channel === "email" ? "email" : "mobile number")).join(" and ")} with the OTP first.`);
      setFormNotice("");
      return;
    }

    if (!acceptedTerms) {
      setFormError("Please accept the Terms of Service and Privacy Policy to continue.");
      setFormNotice("");
      return;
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

    setFormError("");
    setFormNotice("");
    setIsSubmitting(true);
    try {
      await register({
        ...Object.fromEntries(commonFields.map((field) => [field, formData[field]])),
        role,
        profile,
        ...(profileImage ? { profileImage } : {}),
        acceptedTerms: true,
        verification,
      });
      navigate("/");
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setRole("");
    setVerification({ email: "", mobile: "" });
    setProfileImage("");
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
    });

    setFormNotice("");
    setFormError("");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <PageNavigation />
      <div className="px-4 py-10">
        <div className="mx-auto w-full max-w-4xl">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold text-slate-900">
            Health Saathi Registration
          </h1>

          <p className="mt-3 text-sm text-slate-600">
            Create your account according to your role
          </p>
          <p className="mx-auto mt-3 max-w-2xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
            Account details are sent to the configured Health Saathi API.
            Document uploads are not connected yet; do not use real medical or
            license documents in this prototype.
          </p>
        </div>

        {/* Role Selection */}
        {!role && (
          <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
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
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-blue-400 hover:bg-blue-50"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-2xl">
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
                {requiredChannels.includes("email") && (
                  <OtpVerifier
                    channel="email"
                    value={formData.email}
                    isVerified={Boolean(verification.email)}
                    onVerified={(token) => setVerification((current) => ({ ...current, email: token }))}
                  />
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
                {requiredChannels.includes("mobile") && (
                  <OtpVerifier
                    channel="mobile"
                    provider={mobileProvider}
                    value={formData.mobile}
                    isVerified={Boolean(verification.mobile)}
                    onVerified={(token) => setVerification((current) => ({ ...current, mobile: token }))}
                  />
                )}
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

const DocumentUpload = ({ label }) => {
  return (
    <div className="mt-6">
      <label className="mb-2 block text-sm font-medium text-slate-700">
        {label}
      </label>

      <input
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
      />
    </div>
  );
};

export default Register;
