import { useState } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../context/useAuth";

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const fields = [
  ["currentPassword", "Current password", "current-password"],
  ["newPassword", "New password", "new-password"],
  ["confirmPassword", "Confirm new password", "new-password"],
];

const emptyForm = { currentPassword: "", newPassword: "", confirmPassword: "" };

const ChangePassword = () => {
  const { token, updateToken } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handleChange = (event) => {
    setError("");
    setNotice("");
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    setIsSaving(true);
    try {
      const result = await api.patch("/auth/password", {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      }, { token });
      updateToken(result.token, result.refreshToken);
      setForm(emptyForm);
      setNotice("Password changed. Other devices have been signed out.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold text-slate-900">Change password</h2>
      <div className="mt-5 grid gap-5 md:grid-cols-3">
        {fields.map(([name, label, autoComplete]) => (
          <div key={name}>
            <label htmlFor={name} className="mb-2 block text-sm font-medium text-slate-700">{label}</label>
            <input
              id={name}
              name={name}
              type="password"
              autoComplete={autoComplete}
              value={form[name]}
              onChange={handleChange}
              required
              minLength={name === "currentPassword" ? undefined : 8}
              maxLength={128}
              className={inputClass}
            />
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">{error}</p>
      )}
      {notice && (
        <p role="status" className="mt-5 rounded-xl border border-green-300 bg-green-50 p-3 text-sm text-green-900">{notice}</p>
      )}
      <button
        type="submit"
        disabled={isSaving}
        className="mt-6 rounded-xl bg-slate-900 px-6 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
      >
        {isSaving ? "Changing..." : "Change password"}
      </button>
    </form>
  );
};

export default ChangePassword;
