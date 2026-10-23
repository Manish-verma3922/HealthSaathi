import { howItWorksSteps, trustPoints } from "../../data/homeContent";

const HowItWorks = () => (
  <>
    <section className="bg-[#f4f8ff] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
            Simple by design
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Your next step, made clear
          </h2>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {howItWorksSteps.map((step) => (
            <article
              key={step.number}
              className="rounded-2xl border border-blue-100 bg-white p-6"
            >
              <p className="text-sm font-black tracking-widest text-blue-700">
                {step.number}
              </p>
              <h3 className="mt-4 text-lg font-bold text-slate-950">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {step.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
            Building with care
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Trust starts with being clear.
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Health Saathi is an early frontend prototype. We want each step to
            explain what is available now and what still needs real partners and
            verification.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {trustPoints.map(({ title, description, icon: Icon }) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
                <Icon size={20} />
              </span>
              <h3 className="mt-4 font-bold text-slate-950">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  </>
);

export default HowItWorks;
