import { OptionChips } from "@/components/ui";
import { useApi } from "@/hooks/useApi";

// "Who is this for?": Myself or a family member ("" = the account holder).
const PersonChips = ({ value, onChange, label = "For" }) => {
  const { data } = useApi("/family");
  const members = data?.members ?? [];
  if (!members.length) return null;
  return (
    <OptionChips
      label={label}
      options={[{ value: "", label: "Myself" }, ...members.map((member) => ({ value: member._id, label: member.fullName }))]}
      value={value}
      onChange={onChange}
    />
  );
};

export default PersonChips;
