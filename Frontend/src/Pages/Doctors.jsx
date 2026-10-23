import { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import DoctorCard from "../components/DoctorCard";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import SlotPicker from "../components/SlotPicker";

const feeOptions = [
  { label: "Any price", value: "" },
  { label: "Under Rs. 500", value: "under500" },
  { label: "Rs. 500 - 700", value: "500-700" },
  { label: "Rs. 701 - 1,000", value: "701-1000" },
  { label: "Over Rs. 1,000", value: "above1000" },
];

const experienceOptions = [
  { label: "Any experience", value: "" },
  { label: "0 - 5 years", value: "0-5" },
  { label: "6 - 10 years", value: "6-10" },
  { label: "11 - 15 years", value: "11-15" },
  { label: "Over 15 years", value: "15+" },
];

const FilterPanel = ({
  groupPrefix,
  specializations,
  specialization,
  setSpecialization,
  feeRange,
  setFeeRange,
  experience,
  setExperience,
  clearFilters,
}) => (
  <div>
    <details open className="border-b border-slate-200 pb-4">
      <summary className="cursor-pointer text-sm font-bold text-slate-900">
        Specialty
      </summary>
      <div className="mt-3 space-y-1">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="radio"
            name={`${groupPrefix}-specialization`}
            checked={!specialization}
            onChange={() => setSpecialization("")}
            className="h-4 w-4 accent-orange-500"
          />
          All specialties
        </label>
        {specializations.map(({ name, count }) => (
          <label
            key={name}
            className="flex cursor-pointer items-center justify-between gap-2.5 text-sm text-slate-700"
          >
            <span className="flex items-center gap-2.5">
              <input
                type="radio"
                name={`${groupPrefix}-specialization`}
                checked={specialization === name}
                onChange={() => setSpecialization(name)}
                className="h-4 w-4 accent-orange-500"
              />
              {name}
            </span>
            <span className="text-xs text-slate-400">{count}</span>
          </label>
        ))}
      </div>
    </details>

    <details className="border-b border-slate-200 py-4">
      <summary className="cursor-pointer text-sm font-bold text-slate-900">
        Consultation fee
      </summary>
      <div className="mt-3 space-y-2.5">
        {feeOptions.map((option) => (
          <label
            key={option.value || "all-fees"}
            className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700"
          >
            <input
              type="radio"
              name={`${groupPrefix}-feeRange`}
              checked={feeRange === option.value}
              onChange={() => setFeeRange(option.value)}
              className="h-4 w-4 accent-orange-500"
            />
            {option.label}
          </label>
        ))}
      </div>
    </details>

    <details className="border-b border-slate-200 py-4">
      <summary className="cursor-pointer text-sm font-bold text-slate-900">
        Experience
      </summary>
      <div className="mt-3 space-y-2.5">
        {experienceOptions.map((option) => (
          <label
            key={option.value || "all-experience"}
            className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700"
          >
            <input
              type="radio"
              name={`${groupPrefix}-experience`}
              checked={experience === option.value}
              onChange={() => setExperience(option.value)}
              className="h-4 w-4 accent-orange-500"
            />
            {option.label}
          </label>
        ))}
      </div>
    </details>

    <button
      type="button"
      onClick={clearFilters}
      className="pt-4 text-sm font-semibold text-orange-700 hover:text-orange-800"
    >
      Clear all filters
    </button>
  </div>
);

const Doctors = () => {
  const { token, user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [directoryError, setDirectoryError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [feeRange, setFeeRange] = useState("");
  const [experience, setExperience] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [bookingNotice, setBookingNotice] = useState("");
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [scheduledAt, setScheduledAt] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [consultationMode, setConsultationMode] = useState("in_person");
  const [patientNote, setPatientNote] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    api.get(`/doctors?${params.toString()}`, { signal: controller.signal })
      .then(({ doctors: results }) => {
        setDoctors(results.map((doctor) => ({ ...doctor, id: doctor._id })));
        setDirectoryError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setDirectoryError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [search]);

  const specializations = Object.entries(
    doctors.reduce((counts, doctor) => {
      counts[doctor.specialization] = (counts[doctor.specialization] || 0) + 1;
      return counts;
    }, {}),
  ).map(([name, count]) => ({ name, count }));

  const filteredDoctors = useMemo(() => {
    let result = doctors.filter((doctor) => {
      const searchValue = search.toLowerCase().trim();

      const matchesSearch =
        doctor.name.toLowerCase().includes(searchValue) ||
        doctor.specialization.toLowerCase().includes(searchValue);

      const matchesSpecialization =
        specialization === "" || doctor.specialization === specialization;

      let matchesFee = true;

      if (feeRange === "under500") {
        matchesFee = doctor.consultationFee < 500;
      }

      if (feeRange === "500-700") {
        matchesFee =
          doctor.consultationFee >= 500 && doctor.consultationFee <= 700;
      }

      if (feeRange === "701-1000") {
        matchesFee =
          doctor.consultationFee >= 701 && doctor.consultationFee <= 1000;
      }

      if (feeRange === "above1000") {
        matchesFee = doctor.consultationFee > 1000;
      }

      let matchesExperience = true;

      if (experience === "0-5") {
        matchesExperience = doctor.experience <= 5;
      }

      if (experience === "6-10") {
        matchesExperience = doctor.experience >= 6 && doctor.experience <= 10;
      }

      if (experience === "11-15") {
        matchesExperience = doctor.experience >= 11 && doctor.experience <= 15;
      }

      if (experience === "15+") {
        matchesExperience = doctor.experience > 15;
      }

      return (
        matchesSearch &&
        matchesSpecialization &&
        matchesFee &&
        matchesExperience
      );
    });

    if (sortBy === "fee-low") {
      result.sort((a, b) => a.consultationFee - b.consultationFee);
    }

    if (sortBy === "fee-high") {
      result.sort((a, b) => b.consultationFee - a.consultationFee);
    }

    if (sortBy === "experience-low") {
      result.sort((a, b) => a.experience - b.experience);
    }

    if (sortBy === "experience-high") {
      result.sort((a, b) => b.experience - a.experience);
    }

    return result;
  }, [doctors, search, specialization, feeRange, experience, sortBy]);

  const clearFilters = () => {
    setSearch("");
    setSpecialization("");
    setFeeRange("");
    setExperience("");
    setSortBy("");
  };

  const handleBookAppointment = (doctor) => {
    setBookingNotice("");
    setBookingError("");
    setScheduledAt("");
    setConsultationMode("in_person");
    setPatientNote("");
    setBookingDoctor(doctor);
  };

  const handleAppointmentSubmit = async (event) => {
    event.preventDefault();
    if (!bookingDoctor || !token || user?.role !== "patient") return;
    setIsSubmittingBooking(true);
    setBookingError("");
    try {
      const { appointment } = await api.post("/appointments", {
        doctorId: bookingDoctor.id,
        scheduledAt,
        consultationMode,
        patientNote: patientNote.trim(),
      }, { token });
      const when = new Date(appointment.scheduledAt).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      });
      setBookingNotice(
        `Appointment requested with ${bookingDoctor.name} for ${when}. You will see it confirmed once the doctor accepts.`,
      );
      setBookingDoctor(null);
    } catch (error) {
      setBookingError(error.message);
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const filters = {
    specializations,
    specialization,
    setSpecialization,
    feeRange,
    setFeeRange,
    experience,
    setExperience,
    clearFilters,
  };

  return (
    <div className="min-h-screen bg-[#f5f6f7]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:flex lg:h-[calc(100dvh-5rem)] lg:flex-col lg:overflow-hidden lg:px-8 lg:py-2">
        <div className="mb-6 flex flex-col gap-4 lg:mb-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Health Saathi / Doctors
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Find a doctor
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Compare specialists, experience and consultation fees.
            </p>
          </div>

          <label className="flex h-11 w-full items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 shadow-sm focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-100 lg:w-80 lg:shrink-0 xl:w-96">
            <Search size={19} className="shrink-0 text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search doctors or specialties"
              aria-label="Search doctors"
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />
          </label>
        </div>

        {bookingNotice && (
          <p
            role="status"
            className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {bookingNotice}
            {token && user?.role === "patient" && (
              <>
                {" "}
                <Link className="font-semibold underline" to="/my-appointments">
                  View my appointments
                </Link>
              </>
            )}
          </p>
        )}
        {directoryError && (
          <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            Doctor directory API error: {directoryError}
          </p>
        )}
        {bookingDoctor && (
          <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/50 p-4 sm:items-center">
            <form
              onSubmit={handleAppointmentSubmit}
              className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            >
              <h2 className="text-xl font-bold text-slate-950">Request an appointment</h2>
              <p className="mt-2 text-sm text-slate-600">
                {bookingDoctor.name} · {bookingDoctor.specialization}
              </p>
              {token && user?.role !== "patient" && (
                <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  Appointment requests require a patient account.
                </p>
              )}
              {!token && (
                <p className="mt-4 text-sm text-slate-700">
                  <Link to="/login" className="font-semibold text-blue-800 underline">Sign in</Link>
                  {" "}with a patient account to request a time.
                </p>
              )}
              {bookingError && (
                <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  {bookingError}
                </p>
              )}
              <div className="mt-5">
                <SlotPicker doctorId={bookingDoctor.id} value={scheduledAt} onChange={setScheduledAt} />
              </div>
              <fieldset className="mt-4">
                <legend className="text-sm font-semibold text-slate-700">Consultation</legend>
                <div className="mt-2 flex gap-2">
                  {[["in_person", "At clinic"], ["online", "Online call"]].map(([mode, label]) => (
                    <label key={mode} className={`cursor-pointer rounded-xl border px-3 py-2 text-sm ${consultationMode === mode ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200"}`}>
                      <input
                        type="radio"
                        name="consultation-mode"
                        value={mode}
                        checked={consultationMode === mode}
                        onChange={() => setConsultationMode(mode)}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="mt-4 block text-sm font-semibold text-slate-700">
                Reason for visit (optional)
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={patientNote}
                  onChange={(event) => setPatientNote(event.target.value)}
                  placeholder="e.g. fever for 3 days"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                />
              </label>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                The doctor confirms or declines your request. You can follow it in My Appointments.
              </p>
              <div className="mt-5 flex justify-end gap-3">
                <button type="button" onClick={() => setBookingDoctor(null)} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!token || user?.role !== "patient" || !scheduledAt || isSubmittingBooking}
                  className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {isSubmittingBooking ? "Submitting..." : "Submit request"}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:mt-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[250px_minmax(0,1fr)] lg:grid-rows-1 lg:overflow-hidden">
          <aside className="hidden self-start flex-col rounded-lg border border-slate-200 bg-white p-4 lg:flex lg:h-full lg:overflow-hidden">
            <div className="mb-3 flex shrink-0 items-center gap-2 border-b border-slate-200 pb-3">
              <SlidersHorizontal size={17} className="text-orange-600" />
              <h2 className="font-bold text-slate-900">Filter results</h2>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
              <FilterPanel {...filters} groupPrefix="desktop" />
            </div>
          </aside>

          <section className="flex min-h-0 min-w-0 flex-col">
            <details className="mb-4 rounded-lg border border-slate-200 bg-white p-4 lg:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-slate-800">
                <SlidersHorizontal size={17} className="text-orange-600" />
                Filters
              </summary>
              <div className="mt-4 border-t border-slate-200 pt-4">
                <FilterPanel {...filters} groupPrefix="mobile" />
              </div>
            </details>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-3 lg:shrink-0">
              <p className="text-sm text-slate-700">
                <span className="font-bold text-slate-900">
                  {filteredDoctors.length} doctors
                </span>
                {search && <span> for “{search}”</span>}
              </p>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                Sort by
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                >
                  <option value="">Recommended</option>
                  <option value="fee-low">Fee: low to high</option>
                  <option value="fee-high">Fee: high to low</option>
                  <option value="experience-high">Most experienced</option>
                  <option value="experience-low">Least experienced</option>
                </select>
              </label>
            </div>

            <div
              aria-label="Doctor results"
              className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:pb-4 lg:pr-2"
            >
              {isLoading ? (
                <p role="status" className="rounded-lg border border-slate-200 bg-white px-6 py-14 text-center">
                  Loading doctors...
                </p>
              ) : filteredDoctors.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredDoctors.map((doctor) => (
                    <DoctorCard
                      key={doctor.id}
                      doctor={doctor}
                      onBookAppointment={handleBookAppointment}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-white px-6 py-14 text-center">
                  <h2 className="text-lg font-bold text-slate-900">
                    No doctors found
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Try a different search or clear your filters.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-5 rounded-md bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default Doctors;
