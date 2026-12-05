import { useEffect, useState } from "react";
import { BadgeCheck, Camera, Mail, Phone } from "lucide-react";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import ChangePassword from "../components/account/ChangePassword";
import LicenseUpload from "../components/account/LicenseUpload";
import AccountSecurity from "../components/account/AccountSecurity";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import { avatarFor, toProfileImage } from "../utils/profileImage";
import PageHeader from "../components/PageHeader";
import { UserRound as HeaderIcon } from "lucide-react";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const genderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

const addressFields = [
  { name: "address", label: "Address", type: "textarea" },
  { name: "city", label: "City" },
  { name: "state", label: "State" },
  { name: "pincode", label: "Pincode" },
];

// Editable fields per role; mirrors what PATCH /auth/me accepts.
const roleFields = {
  patient: [
    { name: "dateOfBirth", label: "Date of birth", type: "date" },
    { name: "gender", label: "Gender", type: "select", options: genderOptions },
    ...addressFields,
  ],
  doctor: [
    { name: "specialization", label: "Specialization" },
    { name: "qualification", label: "Qualification" },
    { name: "experience", label: "Experience (years)", type: "number" },
    { name: "consultationFee", label: "Consultation fee (₹)", type: "number" },
    { name: "clinicName", label: "Clinic / hospital name" },
    { name: "clinicAddress", label: "Clinic / hospital address", type: "textarea" },
    { name: "about", label: "About you (shown on your public profile)", type: "textarea" },
    { name: "languages", label: "Languages you speak (comma separated, e.g. Hindi, English)" },
  ],
  medical_store: [
    { name: "storeName", label: "Store name" },
    { name: "gstNumber", label: "GST number" },
    { name: "storeAddress", label: "Store address", type: "textarea" },
    { name: "city", label: "City" },
    { name: "state", label: "State" },
    { name: "pincode", label: "Pincode" },
  ],
  lab_partner: [
    { name: "labName", label: "Lab name" },
    { name: "pathologistName", label: "Pathologist who signs reports" },
    { name: "nablNumber", label: "NABL certificate number" },
    { name: "gstNumber", label: "GST number" },
    { name: "labAddress", label: "Lab address", type: "textarea" },
    { name: "city", label: "City" },
    { name: "state", label: "State" },
    { name: "pincode", label: "Pincode" },
  ],
  ambulance_provider: [
    { name: "providerName", label: "Provider / agency name" },
    {
      name: "providerType",
      label: "Provider type",
      type: "select",
      options: [
        { value: "individual", label: "Individual owner-driver" },
        { value: "agency", label: "Ambulance agency" },
        { value: "hospital", label: "Hospital" },
      ],
    },
    { name: "address", label: "Office address", type: "textarea" },
    { name: "city", label: "City" },
    { name: "state", label: "State" },
    { name: "pincode", label: "Pincode" },
  ],
  home_care_provider: [
    { name: "providerName", label: "Your name / agency name" },
    {
      name: "providerType",
      label: "Partner type",
      type: "select",
      options: [
        { value: "individual", label: "Individual (nurse / physio / caregiver)" },
        { value: "agency", label: "Home care agency" },
      ],
    },
    { name: "qualification", label: "Qualification (e.g. GNM, B.Sc Nursing, BPT)" },
    { name: "experience", label: "Experience (years)", type: "number" },
    { name: "address", label: "Address", type: "textarea" },
    { name: "city", label: "City" },
    { name: "state", label: "State" },
    { name: "pincode", label: "Pincode" },
  ],
  delivery_boy: [
    { name: "dateOfBirth", label: "Date of birth", type: "date" },
    { name: "gender", label: "Gender", type: "select", options: genderOptions },
    {
      name: "vehicleType",
      label: "Vehicle type",
      type: "select",
      options: ["bike", "scooter", "cycle", "other"].map((value) => ({
        value,
        label: value[0].toUpperCase() + value.slice(1),
      })),
    },
    { name: "vehicleNumber", label: "Vehicle number" },
    ...addressFields,
  ],
};

const licenseFields = {
  doctor: ["registrationNumber", "Medical registration number"],
  medical_store: ["drugLicenseNumber", "Drug license number"],
  delivery_boy: ["drivingLicenseNumber", "Driving license number"],
  lab_partner: ["labLicenseNumber", "Lab registration number"],
  ambulance_provider: ["registrationNumber", "Registration number"],
  home_care_provider: ["registrationNumber", "Council / agency registration number"],
};

const roleNames = {
  patient: "Patient",
  doctor: "Doctor",
  medical_store: "Medical Store",
  delivery_boy: "Delivery Partner",
  lab_partner: "Diagnostic Lab",
  ambulance_provider: "Ambulance Partner",
  home_care_provider: "Home Care Partner",
  admin: "Admin",
};

const toFormValues = (fields, profile) =>
  Object.fromEntries(
    fields.map(({ name, type }) => {
      const value = profile?.[name];
      if (value === undefined || value === null) return [name, ""];
      if (Array.isArray(value)) return [name, value.join(", ")];
      return [name, type === "date" ? String(value).slice(0, 10) : String(value)];
    }),
  );

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const Profile = () => {
  const { token, user, updateUser } = useAuth();
  const fields = roleFields[user?.role] ?? [];
  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState("");
  const [values, setValues] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const [photoMessage, setPhotoMessage] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get("/auth/me", { token, signal: controller.signal })
      .then(({ user: account, profile: result }) => {
        setProfile(result);
        setFullName(account.fullName);
        setValues(toFormValues(roleFields[account.role] ?? [], result));
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setNotice("");
    setValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");
    const changes = Object.fromEntries(
      fields
        .filter(({ name }) => values[name] !== "")
        .map(({ name, type }) => [name, type === "number" ? Number(values[name]) : values[name]]),
    );
    try {
      const { user: account, profile: result } = await api.patch(
        "/auth/me",
        { fullName, profile: changes },
        { token },
      );
      updateUser(account);
      setProfile(result);
      setValues(toFormValues(fields, result));
      setNotice("Profile saved.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const savePhoto = async (profileImage) => {
    setIsSavingPhoto(true);
    setPhotoMessage("");
    try {
      const { user: account } = await api.patch("/auth/me", { profileImage }, { token });
      updateUser(account);
      setPhotoMessage(profileImage ? "Photo updated." : "Photo removed.");
    } catch (requestError) {
      setPhotoMessage(requestError.message);
    } finally {
      setIsSavingPhoto(false);
    }
  };

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      await savePhoto(await toProfileImage(file));
    } catch (imageError) {
      setPhotoMessage(imageError.message);
    }
  };

  const license = licenseFields[user?.role];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        {!token || !user ? (
          <SignInRequired
            title="Sign in to view your profile"
            message="Your Health Saathi profile is available after you sign in."
          />
        ) : (
          <>
            <PageHeader icon={HeaderIcon} eyebrow="My account" title="My profile" subtitle="Your photo, contact details, password and account settings." />

            <section className="mt-6 flex flex-wrap items-center gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="relative shrink-0">
                <img
                  src={avatarFor(user)}
                  alt={`${user.fullName} profile`}
                  className="h-20 w-20 rounded-full object-cover ring-2 ring-slate-100"
                />
                <label
                  htmlFor="profilePhoto"
                  title="Change photo"
                  className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-blue-600 text-white shadow ring-2 ring-white hover:bg-blue-700"
                >
                  <Camera size={15} />
                  <span className="sr-only">Change photo</span>
                </label>
                <input
                  id="profilePhoto"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  disabled={isSavingPhoto}
                  className="sr-only"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold text-slate-950">{user.fullName}</p>
                <p className="text-sm font-medium text-blue-700">{roleNames[user.role]}</p>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                  {isSavingPhoto && <span className="text-slate-500">Saving photo...</span>}
                  {!isSavingPhoto && photoMessage && (
                    <span role="status" className="text-slate-600">{photoMessage}</span>
                  )}
                  {!isSavingPhoto && user.profileImage && (
                    <button
                      type="button"
                      onClick={() => savePhoto("")}
                      className="font-semibold text-red-600 hover:text-red-700"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1 text-sm text-slate-600">
                <p className="flex items-center gap-2"><Mail size={15} /> {user.email}</p>
                <p className="flex items-center gap-2"><Phone size={15} /> {user.mobile}</p>
              </div>
            </section>

            {profile && ["doctor", "medical_store", "lab_partner"].includes(user.role) && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                <BadgeCheck size={18} className="mt-0.5 shrink-0" />
                {profile.isListed
                  ? "Your profile is publicly listed."
                  : "Your profile is not publicly listed yet. A Health Saathi admin will verify your license and approve your listing."}
              </p>
            )}

            {error && (
              <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                {error}
              </p>
            )}

            {isLoading ? (
              <LoadingSkeleton label="Loading your profile..." variant="cards" rows={4} />
            ) : (
              <form
                onSubmit={handleSubmit}
                className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h2 className="text-xl font-semibold text-slate-900">Edit details</h2>
                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="fullName" className="mb-2 block text-sm font-medium text-slate-700">
                      Full name
                    </label>
                    <input
                      id="fullName"
                      value={fullName}
                      onChange={(event) => {
                        setNotice("");
                        setFullName(event.target.value);
                      }}
                      required
                      minLength={2}
                      className={inputClass}
                    />
                  </div>

                  {license && (
                    <div>
                      <p className="mb-2 block text-sm font-medium text-slate-700">{license[1]}</p>
                      <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700">
                        {profile?.[license[0]] || "—"}
                      </p>
                    </div>
                  )}

                  {fields.map(({ name, label, type, options }) => (
                    <div key={name} className={type === "textarea" ? "md:col-span-2" : undefined}>
                      <label htmlFor={name} className="mb-2 block text-sm font-medium text-slate-700">
                        {label}
                      </label>
                      {type === "textarea" ? (
                        <textarea id={name} name={name} rows={3} value={values[name] ?? ""} onChange={handleChange} className={inputClass} />
                      ) : type === "select" ? (
                        <select id={name} name={name} value={values[name] ?? ""} onChange={handleChange} className={inputClass}>
                          <option value="">Select</option>
                          {options.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={name}
                          name={name}
                          type={type ?? "text"}
                          min={type === "number" ? 0 : undefined}
                          value={values[name] ?? ""}
                          onChange={handleChange}
                          className={inputClass}
                        />
                      )}
                    </div>
                  ))}
                </div>

                {notice && (
                  <p role="status" className="mt-5 rounded-xl border border-green-300 bg-green-50 p-3 text-sm text-green-900">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSaving}
                  className="mt-6 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Save changes"}
                </button>
              </form>
            )}

            <LicenseUpload />
            <ChangePassword />
            <AccountSecurity />
          </>
        )}
      </main>
    </div>
  );
};

export default Profile;
