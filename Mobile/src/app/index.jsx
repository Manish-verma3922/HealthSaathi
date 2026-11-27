import { Redirect } from "expo-router";
import { useAuth } from "@/context/useAuth";
import { homeFor } from "@/navigation/roles";

// Entry point: send everyone to their role's section (guests to the patient home).
export default function Index() {
  const { role } = useAuth();
  return <Redirect href={homeFor(role)} />;
}
