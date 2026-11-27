import { Tabs } from "expo-router";
import AnimatedTabBar from "./AnimatedTabBar";

// Shared tab layout for every role section. `tabs`: [{ name, title, icon }].
const RoleTabs = ({ tabs, gradient }) => (
  <Tabs
    screenOptions={{ headerShown: false, animation: "shift" }}
    tabBar={(props) => <AnimatedTabBar {...props} tabs={tabs} gradient={gradient} />}
  >
    {tabs.map((tab) => (
      <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />
    ))}
  </Tabs>
);

export default RoleTabs;
