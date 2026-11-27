import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, usePathname } from "expo-router";
import { AlertTriangle } from "lucide-react-native";
import { AppText, Button } from "@/components/ui";
import { colors, palette } from "@/theme";
import { reportError } from "@/utils/reportError";

// Shown instead of a blank or red screen when a screen crashes while drawing.
// Rendered outside the app's providers, so it uses nothing but plain UI pieces.
const AppErrorScreen = ({ error, retry }) => {
  const pathname = usePathname();
  useEffect(() => {
    reportError(error, `${pathname} (screen crash)`);
  }, [error, pathname]);

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.icon}>
        <AlertTriangle size={32} color={palette.white} />
      </View>
      <AppText variant="h2" align="center">Something went wrong</AppText>
      <AppText variant="small" color={palette.slate[500]} align="center" style={styles.message}>
        This screen could not be shown. We have been told about the problem. Try again, or go back to the home screen.
      </AppText>
      <View style={styles.actions}>
        <Button title="Try again" onPress={retry} />
        <Button title="Go home" variant="secondary" onPress={() => router.replace("/")} />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24, backgroundColor: colors.background },
  icon: { width: 72, height: 72, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: palette.red[500], marginBottom: 8 },
  message: { maxWidth: 320 },
  actions: { alignSelf: "stretch", gap: 10, marginTop: 12 },
});

export default AppErrorScreen;
