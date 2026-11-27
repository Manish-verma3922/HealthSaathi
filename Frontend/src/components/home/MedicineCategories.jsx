import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { medicineCategories } from "../../data/homeContent";

const colorClasses = {
  rose: "bg-rose-50 text-rose-700 ring-rose-100",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
};

const MedicineCategories = () => (
  <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
          Start exploring
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          What are you looking for?
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
          Browse medicines and health products from pharmacies near you.
        </p>
      </div>
      <Link
        to="/medicines"
        className="inline-flex items-center gap-2 text-sm font-bold text-blue-800 hover:text-blue-950"
      >
        View all medicines <ArrowUpRight size={17} />
      </Link>
    </div>

    <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
      {medicineCategories.map(({ name, icon: Icon, color }) => (
        <Link
          key={name}
          to={`/medicines?category=${encodeURIComponent(name)}`}
          className="group rounded-3xl border border-slate-200 bg-white p-4 shadow-sm transition duration-500 hover:-translate-y-1.5 hover:border-indigo-200 hover:shadow-2xl hover:shadow-indigo-900/10 sm:p-5"
        >
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${colorClasses[color]}`}
          >
            <Icon size={23} />
          </span>
          <span className="mt-5 flex items-center justify-between gap-2 font-semibold text-slate-900">
            {name}
            <ArrowUpRight
              size={16}
              className="shrink-0 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-700"
            />
          </span>
          <span className="mt-1 block text-xs text-slate-500">
            Browse products
          </span>
        </Link>
      ))}
    </div>
  </section>
);

export default MedicineCategories;
