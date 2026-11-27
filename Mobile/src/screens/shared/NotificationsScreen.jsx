import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Bell, CheckCheck } from "lucide-react-native";
import { AppText, Card, EmptyState, ErrorState, HeaderIconButton, LoadingState, ScreenHeader } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { linkToRoute } from "@/navigation/links";
import { useRealtimeEvent } from "@/realtime/useRealtime";
import { palette, radius } from "@/theme";
import { relativeTime } from "@/utils/format";

// In-app notifications for every role (same list as the website's bell).
const NotificationsScreen = () => {
  const router = useRouter();
  const { token, role } = useAuth();
  const { data, error, loading, refreshing, refresh, reload, setData } = useApi("/notifications");
  useRealtimeEvent("notification:new", reload);
  const items = data?.notifications ?? [];

  const open = async (item) => {
    if (!item.readAt) {
      setData((prev) => ({ ...prev, notifications: prev.notifications.map((n) => (n._id === item._id ? { ...n, readAt: new Date().toISOString() } : n)) }));
      api.patch(`/notifications/${item._id}/read`, undefined, { token }).catch(() => {});
    }
    const target = linkToRoute(item.link, role);
    if (target) router.push(target);
  };

  const readAll = async () => {
    await api.patch("/notifications/read-all", undefined, { token }).catch(() => {});
    reload();
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Notifications"
        subtitle={data?.unreadCount ? `${data.unreadCount} unread` : "You're all caught up"}
        right={data?.unreadCount ? <HeaderIconButton icon={CheckCheck} label="Mark all as read" onPress={readAll} /> : null}
      />
      <FlatList
        data={loading || error ? [] : items}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        renderItem={({ item, index }) => (
          <Card index={index} onPress={() => open(item)} style={[styles.card, !item.readAt && styles.unread]}>
            <View style={styles.row}>
              <View style={[styles.dot, !item.readAt && styles.dotOn]} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">{item.title}</AppText>
                {item.body ? <AppText variant="small" color={palette.slate[600]}>{item.body}</AppText> : null}
                <AppText variant="caption" color={palette.slate[400]}>{relativeTime(item.createdAt)}</AppText>
              </View>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Bell} title="No notifications yet" message="Order, appointment and booking updates will appear here." />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 40 },
  gap: { height: 10 },
  card: { paddingVertical: 14 },
  unread: { borderColor: palette.indigo[100], backgroundColor: "#fafaff" },
  row: { flexDirection: "row", gap: 12 },
  dot: { width: 10, height: 10, borderRadius: radius.full, marginTop: 6, backgroundColor: palette.slate[200] },
  dotOn: { backgroundColor: palette.indigo[500] },
});

export default NotificationsScreen;
