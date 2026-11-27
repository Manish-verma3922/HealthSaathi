import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import StarRating from "../reviews/StarRating";

const FeaturedDoctors = () => {
  const carouselRef = useRef(null);
  const [failedImages, setFailedImages] = useState({});
  const [featuredDoctors, setFeaturedDoctors] = useState([]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    api.get("/doctors", { signal: controller.signal })
      .then(({ doctors }) => {
        setFeaturedDoctors(doctors.slice(0, 6).map((doctor) => ({
          ...doctor,
          id: doctor._id,
        })));
        setLoadError("");
      })
      .catch((error) => {
        if (error.name !== "AbortError") setLoadError(error.message);
      });
    return () => controller.abort();
  }, []);

  const scroll = (direction) => {
    carouselRef.current?.scrollBy({
      left: direction * carouselRef.current.clientWidth * 0.8,
      behavior: "smooth",
    });
  };

  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
              Top doctors
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Find a specialist for your needs
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Experienced specialists with their registration checked by our team,
              rated by patients who actually consulted them.
            </p>
          </div>
          <div className="hidden shrink-0 gap-2 sm:flex">
            <button
              type="button"
              aria-label="Previous doctors"
              onClick={() => scroll(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:border-blue-300 hover:text-blue-800"
            >
              <ChevronLeft size={19} />
            </button>
            <button
              type="button"
              aria-label="Next doctors"
              onClick={() => scroll(1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:border-blue-300 hover:text-blue-800"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
        {loadError && (
          <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Doctor API error: {loadError}
          </p>
        )}

        <div
          ref={carouselRef}
          aria-label="Featured doctor profiles"
          className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-4"
        >
          {featuredDoctors.map((doctor) => (
            <article
              key={doctor.id}
              className="group w-[78%] min-w-[250px] max-w-[310px] shrink-0 snap-start overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition duration-500 hover:-translate-y-1.5 hover:border-indigo-200 hover:shadow-2xl hover:shadow-indigo-900/10 sm:w-[46%] lg:w-[31%]"
            >
              <div className="flex h-32 items-center gap-4 bg-gradient-to-br from-indigo-100 via-blue-50 to-cyan-100 px-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-2xl font-bold text-blue-800 shadow-sm">
                  {failedImages[doctor.id] ? (
                    doctor.name
                      .split(" ")
                      .slice(1, 3)
                      .map((part) => part[0])
                      .join("")
                  ) : (
                    <img
                      src={doctor.profileImage}
                      alt=""
                      loading="lazy"
                      onError={() =>
                        setFailedImages((current) => ({
                          ...current,
                          [doctor.id]: true,
                        }))
                      }
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-blue-800">
                    {doctor.specialization}
                  </p>
                  <h3 className="mt-1 truncate text-lg font-bold text-slate-950">
                    {doctor.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {doctor.qualification}
                  </p>
                  {doctor.reviewCount > 0 && <StarRating value={doctor.rating} count={doctor.reviewCount} size={12} className="mt-1" />}
                </div>
              </div>
              <div className="p-5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <Clock3 size={16} className="text-blue-700" />
                    {doctor.experience} years experience
                  </span>
                  <span className="font-bold text-slate-900">
                    ₹{doctor.consultationFee}
                  </span>
                </div>
                <Link
                  to="/doctors"
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 px-4 py-2.5 text-sm font-bold text-blue-800 transition hover:bg-blue-50"
                >
                  View doctor directory <ArrowRight size={16} />
                </Link>
              </div>
            </article>
          ))}
          {!loadError && featuredDoctors.length === 0 && (
            <p role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No doctors are currently published.
            </p>
          )}
        </div>
        <div className="mt-3 flex justify-center sm:hidden">
          <span className="text-xs text-slate-500">
            Swipe to explore doctor profiles
          </span>
        </div>
      </div>
    </section>
  );
};

export default FeaturedDoctors;
