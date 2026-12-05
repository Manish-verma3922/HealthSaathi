import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { LocationProvider } from "@/context/LocationContext";
import { useAuth } from "@/context/useAuth";
import { usePushNotifications } from "@/notifications/usePushNotifications";
// Registers the background location task at startup (riders and ambulance crews).
import "@/location/backgroundLocation";
import { PaymentProvider } from "@/payments/PaymentContext";
import { colors, fontAssets } from "@/theme";
import AppErrorScreen from "@/components/AppErrorScreen";
import { watchGlobalErrors } from "@/utils/reportError";
import { initLanguage } from "@/i18n/translate";

// Keep the splash screen up until fonts and the saved session are ready.
SplashScreen.preventAutoHideAsync().catch(() => {});
watchGlobalErrors();
// Restores the language the person picked (Account → Language); text is translated with Google Translate.
initLanguage();

// A crashing screen shows a friendly "try again" page instead of a blank one.
export const ErrorBoundary = AppErrorScreen;

export const unstable_settings = { anchor: "index" };

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <LocationProvider>
          <CartProvider>
            <PaymentProvider>
              <RootNavigator fontsReady={fontsLoaded || Boolean(fontError)} />
            </PaymentProvider>
          </CartProvider>
        </LocationProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

// One app for every role: each section is only reachable by its own role, so after
// sign-in, sign-out or a role change the router moves the user to the right place.
// The backend still checks every request (requireRole); these guards only shape the UI.
function RootNavigator({ fontsReady }) {
  const { user, role, isLoading } = useAuth();
  const ready = fontsReady && !isLoading;
  usePushNotifications();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, animation: "fade", contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="index" />

        <Stack.Protected guard={!user}>
          <Stack.Screen name="(auth)" options={{ animation: "slide_from_bottom" }} />
        </Stack.Protected>

        {/* Guests browse the patient section, like the website's public pages. */}
        <Stack.Protected guard={!user || role === "patient"}>
          <Stack.Screen name="patient" />
        </Stack.Protected>
        <Stack.Protected guard={role === "doctor"}>
          <Stack.Screen name="doctor" />
        </Stack.Protected>
        <Stack.Protected guard={role === "medical_store"}>
          <Stack.Screen name="store" />
        </Stack.Protected>
        <Stack.Protected guard={role === "delivery_boy"}>
          <Stack.Screen name="delivery" />
        </Stack.Protected>
        <Stack.Protected guard={role === "lab_partner"}>
          <Stack.Screen name="lab" />
        </Stack.Protected>
        <Stack.Protected guard={role === "ambulance_provider"}>
          <Stack.Screen name="ambulance" />
        </Stack.Protected>
        <Stack.Protected guard={role === "home_care_provider"}>
          <Stack.Screen name="homecare" />
        </Stack.Protected>
        <Stack.Protected guard={role === "admin"}>
          <Stack.Screen name="admin" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
