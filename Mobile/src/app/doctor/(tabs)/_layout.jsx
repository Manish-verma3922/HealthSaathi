import RoleTabs from "@/components/navigation/RoleTabs";
import { ROLE_TABS, tabGradient } from "@/navigation/roles";

export default function Layout() {
  return <RoleTabs tabs={ROLE_TABS.doctor} gradient={tabGradient("doctor")} />;
}
