import { useState } from "react";
import { HeartPulse, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import { useFamily } from "../components/family/useFamily";
import { BLOOD_GROUPS, GENDERS, RELATIONS, formatPersonLine } from "../components/health/healthText";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import PageHeader, { HeaderButton } from "../components/PageHeader";
import { Users as HeaderIcon } from "lucide-react";
import { confirmDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const ageOf = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  if (now < new Date(now.getFullYear(), birth.getMonth(), birth.getDate())) age -= 1;
  return age;
};

const blank = { fullName: "", relation: "", dateOfBirth: "", gender: "", mobile: "", bloodGroup: "" };
const fieldClass = "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal";

const MemberForm = ({ initial, busy, onSave, onCancel }) => {
  const [values, setValues] = useState(initial);
  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave(values);
      }}
      className="rounded-2xl border border-blue-100 bg-blue-50/40 p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">
          Full name
          <input required minLength={2} maxLength={120} value={values.fullName} onChange={set("fullName")} className={fieldClass} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Relation
          <select required value={values.relation} onChange={set("relation")} className={fieldClass}>
            <option value="">Choose…</option>
            {Object.entries(RELATIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Date of birth
          <input type="date" max={new Date().toISOString().slice(0, 10)} value={values.dateOfBirth} onChange={set("dateOfBirth")} className={fieldClass} />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Gender
          <select value={values.gender} onChange={set("gender")} className={fieldClass}>
            <option value="">Not specified</option>
            {Object.entries(GENDERS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Mobile (optional)
          <input inputMode="numeric" maxLength={10} value={values.mobile} onChange={set("mobile")} className={fieldClass} placeholder="10-digit number" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Blood group
          <select value={values.bloodGroup} onChange={set("bloodGroup")} className={fieldClass}>
            <option value="">Unknown</option>
            {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-5 flex gap-2">
        <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60">
          {busy ? "Saving..." : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold">Cancel</button>
      </div>
    </form>
  );
};

const Family = () => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members, isLoading, reload } = useFamily(token, isPatient);
  const [editing, setEditing] = useState(null); // "new" or a member id
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const save = async (values) => {
    setBusy(true);
    setError("");
    try {
      const body = { ...values, mobile: values.mobile.trim() };
      const result = editing === "new"
        ? await api.post("/family", body, { token })
        : await api.patch(`/family/${editing}`, body, { token });
      setMessage(result.message);
      setEditing(null);
      await reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (member) => {
    if (!(await confirmDialog({ title: `Remove ${member.fullName}?`, message: "Past appointments and orders stay in your history.", confirmLabel: "Remove" }))) return;
    setError("");
    try {
      const result = await api.delete(`/family/${member._id}`, { token });
      setMessage(result.message);
      await reload();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        {!isPatient ? (
          <SignInRequired title="Sign in to manage your family" message="Add parents, children or your spouse to book consultations and order medicines for them." />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              tone="pink"
              eyebrow="My account"
              title="My family"
              subtitle="Book doctors and order medicines for your family from one account. Each person gets their own health record."
              actions={editing !== "new" && members.length < 10 && (
                <HeaderButton onClick={() => setEditing("new")}>
                  <Plus size={17} /> Add family member
                </HeaderButton>
              )}
            />

            {message && <p role="status" className="mt-6 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">{message}</p>}
            {error && <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">{error}</p>}

            {editing === "new" && (
              <div className="mt-6"><MemberForm initial={blank} busy={busy} onSave={save} onCancel={() => setEditing(null)} /></div>
            )}

            {isLoading ? (
              <LoadingSkeleton label="Loading family…" />
            ) : members.length === 0 && editing !== "new" ? (
              <section className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <UserRound size={36} className="mx-auto text-blue-700" />
                <h2 className="mt-4 text-lg font-bold text-slate-950">No family members yet</h2>
                <p className="mt-1 text-sm text-slate-600">Add your parents, spouse or children to care for them from your account.</p>
              </section>
            ) : (
              <ul className="mt-8 grid gap-4 sm:grid-cols-2">
                {members.map((member) => (
                  <li key={member._id} className={editing === member._id ? "sm:col-span-2" : ""}>
                    {editing === member._id ? (
                      <MemberForm
                        initial={{
                          ...blank,
                          ...member,
                          dateOfBirth: member.dateOfBirth ? member.dateOfBirth.slice(0, 10) : "",
                          gender: member.gender ?? "",
                          mobile: member.mobile ?? "",
                          bloodGroup: member.bloodGroup ?? "",
                        }}
                        busy={busy}
                        onSave={save}
                        onCancel={() => setEditing(null)}
                      />
                    ) : (
                      <article className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-fuchsia-500 text-lg font-bold text-white shadow-lg shadow-pink-500/30">
                              {member.fullName[0]}
                            </span>
                            <div>
                              <h2 className="font-bold text-slate-950">{member.fullName}</h2>
                              <p className="text-sm text-slate-500">{RELATIONS[member.relation]}</p>
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <button type="button" aria-label={`Edit ${member.fullName}`} onClick={() => setEditing(member._id)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button>
                            <button type="button" aria-label={`Remove ${member.fullName}`} onClick={() => remove(member)} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"><Trash2 size={16} /></button>
                          </div>
                        </div>
                        <p className="mt-3 text-sm text-slate-600">{formatPersonLine({ ...member, age: ageOf(member.dateOfBirth) }) || "Add age and blood group for better care."}</p>
                        {member.allergies?.length > 0 && <p className="mt-1 text-sm text-red-700">Allergies: {member.allergies.join(", ")}</p>}
                        <Link to={`/health-records?member=${member._id}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-900">
                          <HeartPulse size={16} /> Health records
                        </Link>
                      </article>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default Family;
