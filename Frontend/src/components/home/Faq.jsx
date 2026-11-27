import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { faqs } from "../../data/homeContent";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const Faq = () => (
  <section className="bg-white py-16 sm:py-24">
    <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
      <Reveal>
        <SectionHeading
          align="left"
          eyebrow="FAQ"
          title="Questions,"
          highlight="answered."
          subtitle="Everything about consultations, refunds, prescriptions and family care."
        />
        <p className="mt-6 text-sm text-slate-600">
          More details in our <Link to="/terms" className="font-semibold text-indigo-700 hover:underline">Terms</Link> and{" "}
          <Link to="/privacy" className="font-semibold text-indigo-700 hover:underline">Privacy Policy</Link>.
        </p>
      </Reveal>
      <div className="space-y-3">
        {faqs.map((item, index) => (
          <Reveal key={item.question} delay={index * 60}>
            <details className="group rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm transition open:border-indigo-200 open:bg-indigo-50/40 open:shadow-md [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-950">
                {item.question}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition duration-300 group-open:rotate-45 group-open:bg-indigo-600 group-open:text-white">
                  <Plus size={17} />
                </span>
              </summary>
              <p className="mt-3 text-sm leading-6 text-slate-600 animate-fade-in">{item.answer}</p>
            </details>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);

export default Faq;
