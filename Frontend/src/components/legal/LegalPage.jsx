import { Link } from "react-router-dom";
import Navbar from "../Navbar";
import { LEGAL, missingLegalDetails } from "../../data/legal";
import PageHeader from "../PageHeader";
import { Scale } from "lucide-react";

// Shows a business detail, or a highlighted placeholder until it is filled in.
export const Detail = ({ value, label }) =>
  value ? <>{value}</> : <mark className="rounded bg-amber-100 px-1 text-amber-900">[{label} – to be added]</mark>;

export const Section = ({ title, children }) => (
  <section className="mt-8">
    <h2 className="text-lg font-bold text-slate-950">{title}</h2>
    <div className="mt-2 space-y-3 text-sm leading-7 text-slate-700">{children}</div>
  </section>
);

const LegalPage = ({ title, children }) => (
  <div className="min-h-screen bg-slate-50">
    <Navbar />
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <PageHeader icon={Scale} tone="violet" eyebrow="Health Saathi" title={title} subtitle={`Last updated ${LEGAL.lastUpdated}`} className="mb-6" />
      {missingLegalDetails.length > 0 && (
        <p role="note" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Draft: some business details are not filled in yet, and this document should be reviewed by a lawyer before launch.
        </p>
      )}
      <article className="rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-10">
        {children}
        <p className="mt-10 border-t border-slate-100 pt-6 text-sm text-slate-500">
          See also: <Link to="/privacy" className="font-semibold text-blue-700">Privacy Policy</Link> ·{" "}
          <Link to="/terms" className="font-semibold text-blue-700">Terms of Service</Link>
        </p>
      </article>
    </main>
  </div>
);

export default LegalPage;
