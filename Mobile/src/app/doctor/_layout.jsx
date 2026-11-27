import RoleStack from "@/components/navigation/RoleStack";

// Tabs plus detail screens that slide in on top of them.
export const unstable_settings = { anchor: "(tabs)" };

export default function Layout() {
  return <RoleStack />;
}
