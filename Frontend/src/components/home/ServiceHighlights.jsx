import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { serviceHighlights } from "../../data/homeContent";

const colorClasses = {
  blue: "bg-blue-100 text-blue-800",
  teal: "bg-teal-100 text-teal-800",
  violet: "bg-violet-100 text-violet-800",
};

const ServiceHighlights = () => (
  <section id="services" className="bg-white py-16 sm:py-20">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
          One friendly starting point
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Explore Health Saathi
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          The platform is being built in stages. These links open the current
          frontend experiences; some features still use demo content.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {serviceHighlights.map(({ title, description, icon: Icon, href, label, color }) => (
          <article
            key={title}
            className="group rounded-2xl border border-slate-200 bg-slate-50 p-6 transition hover:-translate-y-1 hover:border-blue-200 hover:bg-white hover:shadow-lg"
          >
            <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${colorClasses[color]}`}>
              <Icon size={23} />
            </span>
            <h3 className="mt-5 text-lg font-bold text-slate-950">{title}</h3>
            <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">
              {description}
            </p>
            <Link
              to={href}
              className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-800"
            >
              {label}
              <ArrowRight
                size={16}
                className="transition group-hover:translate-x-1"
              />
            </Link>
          </article>
        ))}
      </div>
    </div>
  </section>
);

export default ServiceHighlights;
