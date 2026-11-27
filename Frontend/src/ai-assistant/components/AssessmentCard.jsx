import { Link } from "react-router-dom";
import {
  AlertTriangle, BadgeCheck, ChevronDown, FlaskConical, GraduationCap, Leaf, MessageCircleQuestion, Phone, Pill,
  ShoppingCart, Stethoscope,
} from "lucide-react";
import { TRIAGE } from "../triage";

const LIKELIHOOD = { high: "Zyada sambhavna", medium: "Kuch sambhavna", low: "Kam sambhavna" };

// One part of the answer that opens and closes, so a long answer stays easy to scan.
const Section = ({ icon: Icon, title, count, tone = "text-indigo-600 bg-indigo-50", open = false, children }) => (
  <details open={open} className="group rounded-2xl border border-slate-200 bg-white open:shadow-sm">
    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon size={16} /></span>
      <span className="flex-1 text-sm font-semibold text-slate-900">{title}</span>
      {count > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{count}</span>}
      <ChevronDown size={18} className="text-slate-400 transition group-open:rotate-180" />
    </summary>
    <div className="border-t border-slate-100 px-4 py-3 text-sm leading-6 text-slate-700">{children}</div>
  </details>
);

const Bullets = ({ items, marker = "bg-indigo-400" }) => (
  <ul className="space-y-2">
    {items.map((item) => (
      <li key={item} className="flex gap-2.5"><span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${marker}`} />{item}</li>
    ))}
  </ul>
);

// The verdict at the top of an answer: how urgent it is and what it most likely is.
const ResultSummary = ({ triage, conditions }) => {
  const [main, ...others] = conditions;
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {triage && (
        <div className={`flex items-start gap-3 px-4 py-3 ${triage.bar}`}>
          <triage.icon size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold">{triage.label}</p>
            <p className="text-xs opacity-90">{triage.hint}</p>
          </div>
        </div>
      )}
      {main && (
        <div className="px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Sabse zyada milta hai</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-lg font-bold text-slate-900">
            {main.name}
            {LIKELIHOOD[main.likelihood] && <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">{LIKELIHOOD[main.likelihood]}</span>}
          </p>
          {main.why && <p className="text-sm text-slate-500">{main.why}</p>}
          {others.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">
              <span className="text-slate-400">Ye bhi ho sakta hai: </span>{others.map((c) => c.name).join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

const AssessmentCard = ({ assessment, showQuestions = true }) => {
  if (!assessment) return null;
  const triage = TRIAGE[assessment.triage];
  const {
    possibleConditions = [], tests = [], medicines = [], homeRemedies = [], warningSigns = [], doctors = [], learnedFrom = [],
    followUpQuestions = [], emergencyReasons = [], medicineInfo = [], interactionWarnings = [],
  } = assessment;
  const emergency = assessment.triage === "emergency";
  const final = assessment.stage === "assessment";

  return (
    <div className="mt-4 space-y-3">
      {(final || emergency) && (triage || possibleConditions.length > 0) && (
        <ResultSummary triage={triage} conditions={emergency ? [] : possibleConditions} />
      )}

      {emergency && (
        <div className="flex flex-wrap gap-2">
          <a href="tel:112" className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm"><Phone size={16} /> Call 112</a>
          <a href="tel:108" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-red-700 ring-1 ring-red-200"><Phone size={16} /> Ambulance 108</a>
          {emergencyReasons.includes("Thoughts of self-harm") && (
            <a href="tel:14416" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-indigo-700 ring-1 ring-indigo-200"><Phone size={16} /> Tele-MANAS 14416</a>
          )}
        </div>
      )}

      {interactionWarnings.length > 0 && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          <p className="flex items-center gap-2 font-bold"><AlertTriangle size={16} /> Dawaon ka takraav — dhyan dein</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{interactionWarnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}

      {medicineInfo.length > 0 && (
        <Section icon={Pill} title="Dawa ki jaankari" count={medicineInfo.length} open>
          <ul className="space-y-3">
            {medicineInfo.map((m) => (
              <li key={m.name} className="rounded-xl bg-slate-50 p-3">
                <p className="font-semibold text-slate-900">{m.name} <span className="font-normal text-slate-500">· {m.composition}</span></p>
                {m.uses && <p><span className="text-slate-500">Kis kaam aati hai:</span> {m.uses}</p>}
                {m.sideEffects?.length > 0 && <p><span className="text-slate-500">Aam side effects:</span> {m.sideEffects.join(", ")}</p>}
                {m.seriousInteractions?.length > 0 && <p className="text-rose-800"><span className="text-rose-600">Doctor ke bina saath na lein:</span> {m.seriousInteractions.join(", ")}</p>}
                {m.cheapest?.length > 0 && <p className="mt-1 text-xs text-emerald-800">Isi salt ke saste brand: {m.cheapest.map((b) => `${b.name} ₹${b.price}`).join(" · ")}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {showQuestions && followUpQuestions.length > 0 && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><MessageCircleQuestion size={16} className="text-indigo-600" /> Ye bataiye</p>
          <ol className="mt-2 space-y-1.5 text-sm text-slate-700">
            {followUpQuestions.map((q, index) => (
              <li key={q} className="flex gap-2"><span className="font-semibold text-indigo-600">{index + 1}.</span>{q}</li>
            ))}
          </ol>
        </div>
      )}

      {homeRemedies.length > 0 && (
        <Section icon={Leaf} title={emergency ? "Madad aane tak kya karein" : "Ghar par kya karein"} count={homeRemedies.length} tone="text-emerald-700 bg-emerald-50" open>
          <Bullets items={homeRemedies} marker="bg-emerald-400" />
        </Section>
      )}

      {medicines.length > 0 && (
        <Section icon={Pill} title="Dawaiyan" count={medicines.length} open>
          <ul className="space-y-3">
            {medicines.map((m) => (
              <li key={m.name} className="rounded-xl bg-slate-50 p-3">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  {m.name}
                  {m.requiresPrescription && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800">Doctor ki parchi zaroori</span>}
                </p>
                <dl className="mt-1 grid gap-x-4 gap-y-0.5 sm:grid-cols-[auto_1fr]">
                  {m.dose && <><dt className="text-slate-500">Dose</dt><dd>{m.dose}</dd></>}
                  {m.howToTake && <><dt className="text-slate-500">Kaise lein</dt><dd>{m.howToTake}</dd></>}
                  {m.duration && <><dt className="text-slate-500">Kitne din</dt><dd>{m.duration}</dd></>}
                </dl>
                {m.caution && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">⚠️ {m.caution}</p>}
                {m.alternatives?.length > 0 && (
                  <p className="mt-1 text-xs text-emerald-800">Isi salt ke brand: {m.alternatives.map((b) => `${b.name} ₹${b.price}`).join(" · ")}</p>
                )}
                {m.products?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {m.products.map((p) => (
                      <Link key={p.id} to={`/medicines/${p.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50">
                        <ShoppingCart size={13} /> {p.name} · ₹{p.price}
                      </Link>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {tests.length > 0 && (
        <Section icon={FlaskConical} title="Kaunsi jaanch (test) karwayein" count={tests.length} tone="text-sky-700 bg-sky-50">
          <ul className="space-y-2">
            {tests.map((t) => <li key={t.name}><span className="font-semibold text-slate-900">{t.name}</span>{t.why && <span className="block text-xs text-slate-500">{t.why}</span>}</li>)}
          </ul>
          <Link to="/lab-tests" className="mt-3 inline-flex text-xs font-semibold text-sky-700 hover:underline">Ghar baithe test book karein →</Link>
        </Section>
      )}

      {warningSigns.length > 0 && (
        <Section icon={AlertTriangle} title={emergency ? "Emergency numbers" : "Turant hospital jaayein agar"} count={warningSigns.length} tone="text-red-700 bg-red-50" open={emergency}>
          <Bullets items={warningSigns} marker="bg-red-400" />
        </Section>
      )}

      {doctors.length > 0 && (
        <Section icon={Stethoscope} title={`${assessment.specialist || "Doctor"} se online baat karein`} count={doctors.length} open>
          <div className="grid gap-2 sm:grid-cols-2">
            {doctors.map((d) => (
              <Link key={d.id} to={`/doctors/${d.id}`} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-indigo-300 hover:bg-indigo-50">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">{d.name.replace(/^Dr\.?\s*/i, "").charAt(0)}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-slate-900">{d.name}</span>
                  <span className="block text-xs text-slate-500">{d.specialization} · ₹{d.fee}</span>
                </span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {learnedFrom.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-violet-50 px-3 py-2 text-xs text-violet-900">
          <GraduationCap size={15} className="mt-0.5 shrink-0" />
          <span>Health Saathi doctors ke anubhav se: {learnedFrom.map((l) => `${l.condition} (${l.cases} cases, ${l.doctors} doctors)`).join(", ")}</span>
        </p>
      )}

      {final && (
        <p className="flex items-center gap-1.5 text-xs text-slate-400"><BadgeCheck size={13} /> Ye AI ki salah hai, diagnosis nahi. Doctor ki salah sabse pehle.</p>
      )}
    </div>
  );
};

export default AssessmentCard;
