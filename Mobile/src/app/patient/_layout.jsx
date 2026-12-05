import { View } from "react-native";
import RoleStack from "@/components/navigation/RoleStack";
import FloatingAssistant from "@/components/ai/FloatingAssistant";

// Tabs plus detail screens that slide in on top of them.
export const unstable_settings = { anchor: "(tabs)" };

export default function Layout() {
  return (
    <View style={{ flex: 1 }}>
      <RoleStack />
      {/* Saathi AI floats over the main patient screens. */}
      <FloatingAssistant />
    </View>
  );
}
