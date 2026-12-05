import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Clock, Droplet, FlaskConical, Home, MapPin, Package, UtensilsCrossed } from "lucide-react";
import Navbar from "../components/Navbar";
import ServiceUnavailable from "../components/ServiceUnavailable";
import { useLocation } from "../context/useLocation";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { api } from "../api/client";
import { CATEGORY_LABELS, SAMPLE_LABELS, formatReportTime, rupees } from "../components/lab/labLabels";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";
import StarRating from "../components/reviews/StarRating";

const Fact = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Icon size={18} /></span>
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-0.5 font-semibold text-slate-950">{value}</p>
    </div>
  </div>
);

const LabOption = ({ option, testSlug }) => (
  <li className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="min-w-0">
      <p className="font-bold text-slate-950">
        {option.lab.labName}
        {option.lab.isNabl && (
          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 align-middle text-xs font-semibold text-blue-700">
            <BadgeCheck size={12} /> NABL
          </span>
        )}
      </p>
      {option.lab.reviews > 0 && <StarRating value={option.lab.rating} count={option.lab.reviews} className="mt-1" />}
      <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-600">
        <MapPin size={14} className="shrink-0" /> {option.lab.labAddress}, {option.lab.city}
        {option.distance !== null && <span className="text-slate-500"> · {option.distance} km</span>}
      </p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        {option.homeCollection ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800"><Home size={12} /> Home collection</span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">Lab visit only</span>
        )}
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
          <Clock size={12} /> Report in {formatReportTime(option.reportTimeHours)}
        </span>
      </div>
    </div>
    <div className="text-right">
      <p className="text-2xl font-extrabold text-slate-950">{rupees(option.price)}</p>
      {option.mrp && <p className="text-sm text-slate-500 line-through">{rupees(option.mrp)}</p>}
      <Link to={`/lab-tests/${testSlug}/book/${option.lab._id}`} className="mt-2 inline-block rounded-xl bg-violet-700 px-4 py-2 text-sm font-bold text-white hover:bg-violet-800">
        Book
      </Link>
    </div>
  </li>
);

const LabTestDetails = () => {
  const { testId } = useParams();
  const { location } = useLocation();
  const [sortBy, setSortBy] = useState("price");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useDocumentTitle(data?.test?.name);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ sortBy });
    if (location) {
      query.set("latitude", String(location.latitude));
      query.set("longitude", String(location.longitude));
    }
    api.get(`/lab-tests/${encodeURIComponent(testId)}?${query.toString()}`, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, [testId, sortBy, location]);

  const test = data?.test;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <Link to="/lab-tests" className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900">
          <ArrowLeft size={16} /> All lab tests
        </Link>

        {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
        {!data && !error && <LoadingSkeleton label="Loading test..." />}

        {test && (
          <>
            <header className="mt-5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-violet-100 px-2.5 py-1 font-bold text-violet-800">{CATEGORY_LABELS[test.category] ?? test.category}</span>
                {test.isPackage && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 font-bold text-white"><Package size={12} /> Package</span>
                )}
              </div>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950">{test.name}</h1>
              {test.aliases?.length > 0 && <p className="mt-1 text-sm text-slate-500">Also called {test.aliases.join(", ")}</p>}
              {test.description && <p className="mt-4 max-w-3xl leading-7 text-slate-700">{test.description}</p>}
            </header>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <Fact icon={Droplet} label="Sample" value={SAMPLE_LABELS[test.sampleType] ?? test.sampleType} />
              <Fact
                icon={UtensilsCrossed}
                label="Fasting"
                value={test.fastingRequired ? `Required${test.fastingHours ? ` · ${test.fastingHours} hours` : ""}` : "Not required"}
              />
              <Fact icon={Clock} label="Report" value={`Usually in ${formatReportTime(test.reportTimeHours)}`} />
            </div>

            {test.preparation && (
              <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <h2 className="font-bold text-amber-950">How to prepare</h2>
                <p className="mt-1 text-sm leading-6 text-amber-900">{test.preparation}</p>
              </section>
            )}

            {test.isPackage && test.includes?.length > 0 && (
              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
                <h2 className="font-bold text-slate-950">{test.includes.length} tests included</h2>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {test.includes.map((included) => (
                    <li key={included._id}>
                      <Link to={`/lab-tests/${included.slug}`} className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-violet-700">
                        <FlaskConical size={15} className="text-violet-600" /> {included.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-10" aria-labelledby="labs-heading">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="labs-heading" className="text-xl font-bold text-slate-950">Compare labs</h2>
                  <p className="text-sm text-slate-600">
                    {data.serviceArea ? <>Verified labs in {data.serviceArea.name}</> : "Verified labs on Health Saathi"}
                  </p>
                </div>
                {data.labs.length > 1 && (
                  <div className="flex gap-2" role="group" aria-label="Sort labs">
                    {[["price", "Lowest price"], ...(location ? [["distance", "Nearest"]] : [])].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={sortBy === value}
                        onClick={() => setSortBy(value)}
                        className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${sortBy === value ? "bg-slate-950 text-white" : "border border-slate-300 bg-white text-slate-700"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {data.available === false ? (
                <ServiceUnavailable className="mt-4" />
              ) : data.labs.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
                  No verified lab near you offers this test yet. We are adding partner labs soon.
                </p>
              ) : (
                <>
                  <ul className="mt-4 space-y-3">
                    {data.labs.map((option) => <LabOption key={option.offeringId} option={option} testSlug={test.slug} />)}
                  </ul>
                </>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default LabTestDetails;
