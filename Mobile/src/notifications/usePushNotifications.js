import { useEffect } from "react";
import { useRouter } from "expo-router";
import { useAuth } from "@/context/useAuth";
import { linkToRoute } from "@/navigation/links";
import { getNotifications, registerForPush } from "./pushNotifications";

// Registers the phone for push after sign-in, shows pushes while the app is open,
// and opens the right screen when a notification is tapped (also from a cold start).
export const usePushNotifications = () => {
  const { token, role } = useAuth();
  const router = useRouter();

  useEffect(() => {
    const Notifications = getNotifications();
    if (!Notifications) return;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
  }, []);

  useEffect(() => {
    if (token) registerForPush(token);
  }, [token]);

  useEffect(() => {
    const Notifications = getNotifications();
    if (!Notifications || !token) return undefined;
    const open = (response) => {
      const target = linkToRoute(response?.notification?.request?.content?.data?.link, role);
      if (target) router.push(target);
    };
    // The app was opened by tapping a notification.
    const initial = Notifications.getLastNotificationResponse();
    if (initial) {
      open(initial);
      Notifications.clearLastNotificationResponse?.();
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [token, role, router]);
};
