import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Clock, Droplet, FlaskConical, Package, Search, UtensilsCrossed } from "lucide-react";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import ServiceUnavailable from "../components/ServiceUnavailable";
import { useLocation } from "../context/useLocation";
import { api } from "../api/client";
import { CATEGORY_LABELS, formatReportTime, rupees } from "../components/lab/labLabels";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const TYPES = [["", "All"], ["package", "Packages"], ["test", "Single tests"]];

const TestCard = ({ test }) => (
  <Link
    to={`/lab-tests/${test.slug}`}
    className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md"
  >
    <div className="flex items-start justify-between gap-3">
      <h3 className="font-bold leading-snug text-slate-950">{test.name}</h3>
      {test.isPackage && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-bold text-violet-800">
          <Package size={12} /> Package
        </span>
      )}
    </div>
    {test.isPackage && test.includes?.length > 0 && (
      <p className="mt-1 text-sm text-slate-600">{test.includes.length} tests included</p>
    )}
    <div className="mt-3 flex flex-wrap gap-2 text-xs">
      <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{CATEGORY_LABELS[test.category] ?? test.category}</span>
      {test.fastingRequired ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
          <UtensilsCrossed size={12} /> Fasting {test.fastingHours ? `${test.fastingHours} hrs` : "needed"}
        </span>
      ) : (
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">No fasting</span>
      )}
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
        <Clock size={12} /> Report in {formatReportTime(test.reportTimeHours)}
      </span>
    </div>
    <div className="mt-auto pt-4">
      {test.fromPrice !== null && test.fromPrice !== undefined ? (
        <p className="text-sm text-slate-600">
          From <span className="text-lg font-extrabold text-slate-950">{rupees(test.fromPrice)}</span>
          {" "}at {test.labCount} lab{test.labCount === 1 ? "" : "s"}
        </p>
      ) : (
        <p className="text-sm font-medium text-slate-500">No lab near you offers this yet</p>
      )}
    </div>
  </Link>
);

const LabTests = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location } = useLocation();
  const search = searchParams.get("search") ?? "";
  const category = searchParams.get("category") ?? "";
  const type = searchParams.get("type") ?? "";
  const [searchText, setSearchText] = useState(search);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    const controller = new AbortController();
    api.get("/lab-tests/categories", { signal: controller.signal })
      .then((data) => setCategories(data.categories ?? []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (search) query.set("search", search);
    if (category) query.set("category", category);
    if (type) query.set("type", type);
    if (location) {
      query.set("latitude", String(location.latitude));
      query.set("longitude", String(location.longitude));
    }
    api.get(`/lab-tests?${query.toString()}`, { signal: controller.signal })
      .then((data) => {
        setResult(data);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, [search, category, type, location]);

  const submitSearch = (event) => {
    event.preventDefault();
    setParam("search", searchText.trim());
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          tone="violet"
          icon={FlaskConical}
          eyebrow="Lab tests"
          title="Book lab tests near you"
          subtitle="Compare prices across verified labs, check fasting instructions and choose home sample collection or a lab visit."
        >
          <form onSubmit={submitSearch} role="search" className="flex max-w-2xl gap-2">
            <label className="relative flex-1">
              <span className="sr-only">Search tests</span>
              <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search CBC, thyroid, sugar, full body checkup..."
                className="w-full rounded-xl border-0 py-3 pl-10 pr-3 text-sm text-slate-900 outline-none ring-2 ring-transparent focus:ring-violet-300"
              />
            </label>
            <button type="submit" className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950">Search</button>
          </form>
        </PageHeader>

        <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Test type">
          {TYPES.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={type === value}
              onClick={() => setParam("type", value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${type === value ? "bg-slate-950 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {categories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Category">
            <button
              type="button"
              aria-pressed={!category}
              onClick={() => setParam("category", "")}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${!category ? "bg-violet-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-violet-50"}`}
            >
              All categories
            </button>
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={category === item.id}
                onClick={() => setParam("category", item.id)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${category === item.id ? "bg-violet-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-violet-50"}`}
              >
                {CATEGORY_LABELS[item.id] ?? item.id}
              </button>
            ))}
          </div>
        )}

        {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>}

        {!result && !error && <LoadingSkeleton label="Loading tests..." />}

        {result?.available === false && <ServiceUnavailable className="mt-8" />}

        {result?.available && (
          result.tests.length === 0 ? (
            <section className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <Droplet className="mx-auto text-slate-400" size={28} />
              <p className="mt-3 font-semibold text-slate-900">No tests match your search.</p>
              <p className="mt-1 text-sm text-slate-600">Try another name, such as “sugar” or “thyroid”.</p>
            </section>
          ) : (
            <section className="mt-8" aria-label="Lab tests">
              <p className="text-sm text-slate-600">{result.count} test{result.count === 1 ? "" : "s"}{result.serviceArea && <> in {result.serviceArea.name}</>}</p>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {result.tests.map((test) => (
                  <li key={test._id}><TestCard test={test} /></li>
                ))}
              </ul>
            </section>
          )
        )}

        <p className="mt-10 text-xs leading-5 text-slate-500">
          Test information is general guidance. Follow your doctor’s advice on which tests you need. Reports are verified and released by the lab’s pathologist.
        </p>
      </main>
    </div>
  );
};

export default LabTests;
