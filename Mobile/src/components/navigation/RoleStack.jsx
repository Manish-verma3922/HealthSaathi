import { Stack } from "expo-router";
import { colors } from "@/theme";

// Every role section: the tab bar screens, with detail screens sliding in on top.
const RoleStack = () => (
  <Stack screenOptions={{ headerShown: false, animation: "slide_from_right", contentStyle: { backgroundColor: colors.background } }}>
    <Stack.Screen name="(tabs)" />
  </Stack>
);

export default RoleStack;
