import { Platform } from "react-native";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { api } from "@/api/client";

// Push notifications that arrive while the app is closed (sent by the backend through Expo's
// free push service). They need an installed build of the app: since SDK 53, Expo Go on
// Android cannot receive remote pushes, so there this module quietly does nothing and the
// app keeps using in-app notifications.
const PUSH_TOKEN_KEY = "healthSaathi.pushToken";

// Same check expo-notifications uses itself. (Constants.executionEnvironment can't be used:
// "storeClient" means Expo Go *or* a development build, and dev builds do support push.)
export const pushSupported = !isRunningInExpoGo() && Device.isDevice;

// Loaded lazily so Expo Go never touches the push APIs it doesn't support.
let notificationsModule = null;
export const getNotifications = () => {
  if (!pushSupported) return null;
  // Required lazily on purpose (see above).
  notificationsModule ??= require("expo-notifications");
  return notificationsModule;
};

// The EAS project id that `npx eas-cli init` writes into app.json.
const projectId = () => Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;

// Asks for permission, gets this phone's push token and links it to the signed-in account.
// Returns the token, or null when push isn't available. Never throws.
export const registerForPush = async (authToken) => {
  const Notifications = getNotifications();
  if (!Notifications || !authToken) return null;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Health Saathi updates",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 120, 200],
        lightColor: "#4F46E5",
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return null;

    const id = projectId();
    if (!id) {
      console.info("Push notifications: run `npx eas-cli init` in Mobile/ to link an EAS project.");
      return null;
    }
    const { data: pushToken } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await api.post("/notifications/mobile-push/register", { token: pushToken, platform: Platform.OS }, { token: authToken });
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, pushToken);
    return pushToken;
  } catch (error) {
    console.info("Push notifications unavailable:", error.message);
    return null;
  }
};

// On sign-out: stop sending this account's notifications to this phone. Never throws.
export const unregisterPush = async (authToken) => {
  try {
    const pushToken = await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
    if (!pushToken) return;
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
    if (authToken) await api.post("/notifications/mobile-push/unregister", { token: pushToken }, { token: authToken });
  } catch {
    // The server forgets the token anyway once another account registers this phone.
  }
};
