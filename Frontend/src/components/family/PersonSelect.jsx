import { Users } from "lucide-react";
import { Link } from "react-router-dom";
import { RELATIONS } from "../health/healthText";

/**
 * "Who is this for?" — Myself or one of the family members.
 * `value` is "" for the account holder, otherwise a member id.
 */
const PersonSelect = ({ members, value, onChange, label = "Who is this for?", id = "person-select" }) => (
  <div>
    <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
      <Users size={15} className="text-blue-700" /> {label}
    </label>
    <div className="mt-1.5 flex flex-wrap items-center gap-2">
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
      >
        <option value="">Myself</option>
        {members.map((member) => (
          <option key={member._id} value={member._id}>
            {member.fullName} ({RELATIONS[member.relation] ?? member.relation})
          </option>
        ))}
      </select>
      <Link to="/family" className="text-xs font-semibold text-blue-700 hover:text-blue-900">
        {members.length ? "Manage family" : "+ Add family member"}
      </Link>
    </div>
  </div>
);

export default PersonSelect;
