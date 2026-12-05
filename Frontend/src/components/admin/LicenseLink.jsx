import { useState } from "react";
import { FileCheck2, FileWarning } from "lucide-react";
import { openProtectedFile } from "../../utils/openProtectedFile";

// The partner's profile photo and uploaded licence document, for the admin to check before approving.
const LicenseLink = ({ profile, token }) => {
  const [error, setError] = useState("");
  const userId = profile?.user?._id ?? profile?.user;
  if (!userId) return null;
  const photo = profile.user?.profileImage || profile.profileImage;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
      {photo ? (
        <img src={photo} alt={`${profile.user?.fullName ?? "Partner"} profile`} className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-200" />
      ) : (
        <span className="font-semibold text-slate-500">No profile photo</span>
      )}
      {profile.license ? (
        <button
          type="button"
          onClick={() => openProtectedFile(`/admin/users/${userId}/license/file`, token).catch((openError) => setError(openError.message))}
          className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline"
        >
          <FileCheck2 size={13} /> View licence document ({profile.license.fileName})
        </button>
      ) : (
        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
          <FileWarning size={13} /> Licence document not uploaded yet
        </span>
      )}
      {error && <span className="text-red-700">{error}</span>}
    </div>
  );
};

export default LicenseLink;
