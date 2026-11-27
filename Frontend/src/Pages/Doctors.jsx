import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, SearchX, SlidersHorizontal, X, Zap } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import DoctorCard from "../components/DoctorCard";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import BookingDialog from "../components/doctors/BookingDialog";
import { useInstantConsult } from "../components/doctors/useInstantConsult";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import ReviewsList from "../components/reviews/ReviewsList";
import DoctorsHero from "../components/doctors/DoctorsHero";
import DoctorFilters from "../components/doctors/DoctorFilters";
import { experienceOptions, feeOptions, sortOptions } from "../components/doctors/doctorsData";

const Doctors = () => {
  const { token, user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [directoryError, setDirectoryError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [searchParams] = useSearchParams();
  // Specialty shortcuts on the home page open this page with ?search=.
  const [search, setSearch] = useState(() => searchParams.get("search") ?? "");
  const [specialization, setSpecialization] = useState("");
  const [feeRange, setFeeRange] = useState("");
  const [experience, setExperience] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [onlyOnline, setOnlyOnline] = useState(false);
  const [bookingNotice, setBookingNotice] = useState("");
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  // Who the booking or instant consultation is for ("" = the account holder).
  const [memberId, setMemberId] = useState("");
  const [reviewsDoctor, setReviewsDoctor] = useState(null);
  useEffect(() => {
    if (!reviewsDoctor) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setReviewsDoctor(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [reviewsDoctor]);


  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    const load = () => api.get(`/doctors?${params.toString()}`, { signal: controller.signal })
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
    load();
    // Refresh so "Online now" stays accurate while the page is open.
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 30_000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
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

      if (onlyOnline && !doctor.isAvailableNow) return false;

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

    if (sortBy === "rating") {
      result.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
    }

    return result;
  }, [doctors, search, specialization, feeRange, experience, sortBy, onlyOnline]);

  const clearFilters = () => {
    setSearch("");
    setSpecialization("");
    setFeeRange("");
    setExperience("");
    setSortBy("");
    setOnlyOnline(false);
  };

  const handleBookAppointment = (doctor) => {
    setBookingNotice("");
    setBookingDoctor(doctor);
  };

  // "Consult now" for doctors who are online.
  const consult = useInstantConsult(setBookingNotice);
  const handleConsultNow = (doctor) => consult.start(doctor, memberId);
  const startingConsultId = consult.startingId;

  const filters = {
    specializations,
    specialization,
    setSpecialization,
    feeRange,
    setFeeRange,
    experience,
    setExperience,
    onlyOnline,
    setOnlyOnline,
    clearFilters,
  };

  const onlineDoctors = doctors.filter((doctor) => doctor.isAvailableNow);
  const activeChips = [
    specialization && { key: "spec", label: specialization, clear: () => setSpecialization("") },
    feeRange && { key: "fee", label: feeOptions.find((option) => option.value === feeRange)?.label, clear: () => setFeeRange("") },
    experience && { key: "exp", label: `${experienceOptions.find((option) => option.value === experience)?.label} experience`, clear: () => setExperience("") },
    onlyOnline && { key: "online", label: "Online now", clear: () => setOnlyOnline(false) },
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <DoctorsHero
        search={search}
        setSearch={setSearch}
        doctors={doctors}
        specializations={specializations}
        specialization={specialization}
        setSpecialization={setSpecialization}
      />

      <main className="relative mx-auto -mt-10 max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        {bookingNotice && (
          <p
            role="status"
            className="mb-5 flex flex-wrap items-center gap-2 rounded-2xl border border-indigo-200 bg-white px-5 py-4 text-sm text-slate-800 shadow-xl shadow-indigo-900/10 animate-fade-up"
          >
            <CheckCircle2 size={18} className="shrink-0 text-indigo-600" />
            <span className="flex-1">{bookingNotice}</span>
            {token && user?.role === "patient" && (
              <Link className="font-bold text-indigo-700 hover:underline" to="/my-appointments">
                View my appointments
              </Link>
            )}
          </p>
        )}
        {directoryError && (
          <p role="alert" className="mb-5 rounded-2xl border border-red-200 bg-white px-5 py-4 text-sm text-red-800 shadow-xl">
            Doctor directory API error: {directoryError}
          </p>
        )}

        {/* Doctors who can be consulted right now */}
        {onlineDoctors.length > 0 && (
          <section className="mb-8 rounded-3xl border border-green-100 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 text-white"><Zap size={18} /></span>
                Available for instant consultation
              </h2>
              <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700 ring-1 ring-green-200">{onlineDoctors.length} online</span>
            </div>
            <ul className="mt-5 flex snap-x gap-4 overflow-x-auto pb-2">
              {onlineDoctors.map((doctor) => (
                <li key={doctor.id} className="flex w-72 shrink-0 snap-start items-center gap-3 rounded-2xl border border-slate-100 bg-gradient-to-br from-green-50/70 to-white p-3">
                  <span className="relative shrink-0">
                    <img src={doctor.profileImage} alt="" className="h-14 w-14 rounded-2xl object-cover" />
                    <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-green-500" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-950">{doctor.name}</span>
                    <span className="block truncate text-xs text-slate-500">{doctor.specialization} · ₹{doctor.consultationFee}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleConsultNow(doctor)}
                    disabled={startingConsultId === doctor.id}
                    aria-label={`Consult ${doctor.name} now`}
                    className="rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-md transition hover:shadow-lg disabled:opacity-60"
                  >
                    {startingConsultId === doctor.id ? "…" : "Consult"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {isPatient && members.length > 0 && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
            <PersonSelect id="directory-person" label="Booking for" members={members} value={memberId} onChange={setMemberId} />
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5">
              <div className="mb-5 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white"><SlidersHorizontal size={17} /></span>
                <h2 className="font-extrabold text-slate-950">Filter results</h2>
              </div>
              <DoctorFilters {...filters} groupPrefix="desktop" />
            </div>
          </aside>

          <section className="min-w-0">
            <details className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-800">
                <SlidersHorizontal size={17} className="text-indigo-600" />
                Filters
                {activeChips.length > 0 && <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">{activeChips.length}</span>}
              </summary>
              <div className="mt-4 border-t border-slate-100 pt-4">
                <DoctorFilters {...filters} groupPrefix="mobile" />
              </div>
            </details>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span className="text-base font-extrabold text-slate-950">{filteredDoctors.length} doctors</span>
                {search && <span>for “{search}”</span>}
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.clear}
                    aria-label={`Remove filter ${chip.label}`}
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100 transition hover:bg-indigo-100"
                  >
                    {chip.label} <X size={12} />
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-500">
                Sort by
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                >
                  {sortOptions.map(([value, label]) => <option key={value || "recommended"} value={value}>{label}</option>)}
                </select>
              </label>
            </div>

            <div aria-label="Doctor results">
              {isLoading ? (
                <div role="status" aria-label="Loading doctors" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <div key={index} className="h-96 animate-pulse rounded-3xl border border-slate-200 bg-white p-5">
                      <div className="mx-auto mt-6 h-24 w-24 rounded-full bg-slate-200" />
                      <div className="mx-auto mt-6 h-3 w-24 rounded bg-slate-200" />
                      <div className="mx-auto mt-3 h-5 w-40 rounded bg-slate-200" />
                      <div className="mx-auto mt-3 h-3 w-32 rounded bg-slate-100" />
                      <div className="mt-16 h-10 rounded-xl bg-slate-200" />
                    </div>
                  ))}
                  <span className="sr-only">Loading doctors...</span>
                </div>
              ) : filteredDoctors.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredDoctors.map((doctor, index) => (
                    <div key={doctor.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
                      <DoctorCard
                        doctor={doctor}
                        onBookAppointment={handleBookAppointment}
                        onConsultNow={handleConsultNow}
                        onShowReviews={setReviewsDoctor}
                        isStartingConsult={startingConsultId === doctor.id}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-cyan-50 text-indigo-600 animate-float">
                    <SearchX size={30} />
                  </span>
                  <h2 className="mt-5 text-lg font-extrabold text-slate-950">
                    No doctors found
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Try a different search or clear your filters.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-6 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Reviews of one doctor */}
      {reviewsDoctor && (
        <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm animate-fade-in sm:items-center" onClick={() => setReviewsDoctor(null)}>
          <section
            role="dialog"
            aria-label={`Reviews of ${reviewsDoctor.name}`}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl animate-fade-up [animation-duration:0.4s]"
          >
            <div className="relative flex items-center gap-4 bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 px-6 py-5 text-white">
              <img src={reviewsDoctor.profileImage} alt="" className="h-14 w-14 rounded-2xl border-2 border-white/60 object-cover" />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl font-extrabold">{reviewsDoctor.name}</h2>
                <p className="text-sm text-white/80">{reviewsDoctor.specialization} · {reviewsDoctor.experience} years experience</p>
              </div>
              <button type="button" onClick={() => setReviewsDoctor(null)} aria-label="Close" className="rounded-full bg-white/15 p-2 transition hover:bg-white/25"><X size={18} /></button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-6">
              <ReviewsList targetType="doctor" target={reviewsDoctor.id} />
            </div>
            <div className="border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={() => {
                  const doctor = reviewsDoctor;
                  setReviewsDoctor(null);
                  handleBookAppointment(doctor);
                }}
                className="w-full rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white"
              >
                Book Appointment
              </button>
            </div>
          </section>
        </div>
      )}

      {bookingDoctor && (
        <BookingDialog
          doctor={bookingDoctor}
          members={members}
          memberId={memberId}
          setMemberId={setMemberId}
          onClose={() => setBookingDoctor(null)}
          onBooked={(message) => {
            setBookingDoctor(null);
            setBookingNotice(message);
          }}
        />
      )}
    </div>
  );
};

export default Doctors;
