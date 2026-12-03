import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Clock, Syringe } from "lucide-react";
import PatientPage from "../components/account/PatientPage";
import PersonSelect from "../components/family/PersonSelect";
import { useFamily } from "../components/family/useFamily";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const STATUS = {
  given: { label: "Given", className: "bg-emerald-100 text-emerald-800", icon: CheckCircle2 },
  overdue: { label: "Overdue", className: "bg-red-100 text-red-800", icon: Clock },
  due_soon: { label: "Due soon", className: "bg-amber-100 text-amber-900", icon: Clock },
  upcoming: { label: "Upcoming", className: "bg-slate-100 text-slate-600", icon: Circle },
};
const formatDate = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

const Vaccinations = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  // null = not chosen yet: the youngest child in the family is shown first.
  const [chosenId, setMemberId] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const youngestChild = useMemo(() => {
    const child = [...members].filter((member) => member.dateOfBirth).sort((a, b) => new Date(b.dateOfBirth) - new Date(a.dateOfBirth))[0];
    const eighteenYears = 18 * 365 * 86_400_000;
    return child && new Date(child.dateOfBirth).getTime() > new Date(today()).getTime() - eighteenYears ? child._id : "";
  }, [members]);
  const memberId = chosenId ?? youngestChild;

  const load = useCallback(() => api.get(`/vaccinations${memberId ? `?member=${memberId}` : ""}`, { token })
    .then((result) => {
      setData(result);
      setError("");
    })
    .catch((requestError) => setError(requestError.message)), [token, memberId]);
  useEffect(() => {
    if (isPatient) load();
  }, [isPatient, load]);

  const mark = async (dose, givenOn) => {
    setBusy(dose.key);
    try {
      await api.put(`/vaccinations/${dose.key}`, { memberId: memberId || undefined, givenOn }, { token });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  };

  const groups = (data?.schedule ?? []).reduce((all, dose) => {
    const last = all[all.length - 1];
    if (last?.age === dose.age) last.doses.push(dose);
    else all.push({ age: dose.age, doses: [dose] });
    return all;
  }, []);

  return (
    <PatientPage icon={Syringe} tone="emerald" title="Vaccination schedule" subtitle="Every vaccine your child needs, with due dates and reminders 3 days before and on the day.">
      <PersonSelect id="vaccine-person" label="Schedule for" members={members} value={memberId} onChange={setMemberId} />
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!data ? <LoadingSkeleton label="Loading…" /> : data.needsDateOfBirth ? (
        <p className="mt-6 rounded-2xl bg-amber-50 p-5 text-sm text-amber-900">
          Add {data.name}&apos;s date of birth to see the schedule: <Link to={memberId ? "/family" : "/profile"} className="font-bold underline">{memberId ? "My family" : "My profile"}</Link>.
        </p>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            {Object.entries(STATUS).map(([key, { label, className }]) => (
              <span key={key} className={`rounded-xl px-3 py-1.5 font-semibold ${className}`}>{label}: {data.summary[key] ?? 0}</span>
            ))}
          </div>
          {!data.isChild && <p className="mt-4 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">This schedule is for children up to 18 years. Choose a child above.</p>}
          <ol className="mt-6 space-y-4">
            {groups.map((group) => (
              <li key={group.age} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-bold text-slate-950">{group.age} <span className="text-sm font-normal text-slate-500">· due {formatDate(group.doses[0].dueDate)}</span></h2>
                <ul className="mt-3 divide-y divide-slate-100">
                  {group.doses.map((dose) => {
                    const { label, className, icon: Icon } = STATUS[dose.status];
                    return (
                      <li key={dose.key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{dose.name}</p>
                          <p className="text-xs text-slate-500">Protects against {dose.protectsAgainst}{dose.givenOn ? ` · given ${formatDate(dose.givenOn)}` : ""}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${className}`}><Icon size={13} /> {label}</span>
                          {dose.status === "given" ? (
                            <button type="button" disabled={busy === dose.key} onClick={() => mark(dose, null)} className="text-xs font-semibold text-slate-500 underline">Undo</button>
                          ) : (
                            <button type="button" disabled={busy === dose.key} aria-label={`Mark ${dose.name} as given`} onClick={() => mark(dose, dose.dueDate < today() ? dose.dueDate : today())} className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white disabled:opacity-50">Mark given</button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-xs text-slate-500">{data.source}</p>
        </>
      )}
    </PatientPage>
  );
};

export default Vaccinations;
