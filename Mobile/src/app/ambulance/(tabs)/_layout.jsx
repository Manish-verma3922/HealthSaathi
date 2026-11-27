import RoleTabs from "@/components/navigation/RoleTabs";
import { ROLE_TABS, tabGradient } from "@/navigation/roles";

export default function Layout() {
  return <RoleTabs tabs={ROLE_TABS.ambulance_provider} gradient={tabGradient("ambulance_provider")} />;
}
