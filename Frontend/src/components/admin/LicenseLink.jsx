import { useState } from "react";
import { FileCheck2, FileWarning } from "lucide-react";
import { openProtectedFile } from "../../utils/openProtectedFile";

// The partner's uploaded licence document, for the admin to check before approving.
const LicenseLink = ({ profile, token }) => {
  const [error, setError] = useState("");
  const userId = profile?.user?._id ?? profile?.user;
  if (!userId) return null;
  if (!profile.license) {
    return (
      <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
        <FileWarning size={13} /> Licence document not uploaded yet
      </p>
    );
  }
  return (
    <p className="mt-1 text-xs">
      <button
        type="button"
        onClick={() => openProtectedFile(`/admin/users/${userId}/license/file`, token).catch((openError) => setError(openError.message))}
        className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
      >
        <FileCheck2 size={13} /> View licence document ({profile.license.fileName})
      </button>
      {error && <span className="ml-2 text-red-700">{error}</span>}
    </p>
  );
};

export default LicenseLink;
