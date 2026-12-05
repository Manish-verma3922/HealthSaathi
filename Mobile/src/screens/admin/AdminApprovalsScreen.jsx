import { useState } from "react";
import { Alert, FlatList, Image, Linking, RefreshControl, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { BadgeCheck, Ban, FileCheck2, FileWarning, Mail, Phone, UserCheck } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, Notice, ScreenHeader, SegmentedTabs } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette, roleThemes } from "@/theme";
import { formatDate, titleCase } from "@/utils/format";
import { openProtectedFile } from "@/utils/files";

// Approve / suspend doctors, delivery partners, ambulance providers and home care partners (same actions as the website).
const SOURCES = {
  doctors: {
    path: "/admin/doctors",
    key: "doctors",
    approved: (item) => item.isListed,
    title: (item) => item.name || item.user?.fullName,
    details: (item) => [item.specialization, item.qualification, item.registrationNumber && `Reg. ${item.registrationNumber}`, item.experience != null && `${item.experience} yrs`].filter(Boolean).join(" · "),
    toggle: (item, value) => [`/admin/doctors/${item._id}/listing`, { isListed: value }],
    approveLabel: "Verify & list",
  },
  riders: {
    path: "/admin/riders",
    key: "riders",
    approved: (item) => item.isApproved,
    title: (item) => item.user?.fullName,
    details: (item) => [item.vehicleType && titleCase(item.vehicleType), item.vehicleNumber, item.drivingLicenseNumber && `DL ${item.drivingLicenseNumber}`, item.city].filter(Boolean).join(" · "),
    toggle: (item, value) => [`/admin/riders/${item._id}/approval`, { isApproved: value }],
    approveLabel: "Approve",
  },
  providers: {
    path: "/admin/ambulance/providers",
    key: "providers",
    approved: (item) => item.isApproved,
    title: (item) => item.providerName || item.user?.fullName,
    details: (item) => [item.providerType && titleCase(item.providerType), item.registrationNumber, item.city].filter(Boolean).join(" · "),
    toggle: (item, value) => [`/admin/ambulance/providers/${item._id}/approval`, { isApproved: value }],
    approveLabel: "Approve",
  },
  homecare: {
    path: "/admin/home-care/providers",
    key: "providers",
    approved: (item) => item.isApproved,
    title: (item) => item.providerName || item.user?.fullName,
    details: (item) => [item.qualification, item.experience != null && `${item.experience} yrs`, item.categories?.map((category) => titleCase(category.replace("_", " "))).join(", "), item.city].filter(Boolean).join(" · "),
    toggle: (item, value) => [`/admin/home-care/providers/${item._id}/approval`, { isApproved: value }],
    approveLabel: "Approve",
  },
};

const AdminApprovalsScreen = () => {
  const params = useLocalSearchParams();
  const { token } = useAuth();
  const [tab, setTab] = useState(SOURCES[params.tab] ? params.tab : "doctors");
  const [show, setShow] = useState("pending");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const source = SOURCES[tab];
  const { data, error, loading, refreshing, refresh, reload } = useApi(`${source.path}?status=${show === "pending" ? "pending" : tab === "doctors" ? "listed" : "approved"}`);
  const items = data?.[source.key] ?? [];

  const toggle = (item, value) => {
    const [path, body] = source.toggle(item, value);
    const run = async () => {
      setBusy(String(item._id));
      setMessage({ tone: "info", text: "" });
      try {
        const result = await api.patch(path, body, { token });
        setMessage({ tone: "success", text: result.message });
        await reload();
      } catch (err) {
        setMessage({ tone: "error", text: err.message });
      } finally {
        setBusy("");
      }
    };
    if (value) run();
    else Alert.alert("Suspend this account?", "They will stop receiving bookings until approved again.", [{ text: "Cancel", style: "cancel" }, { text: "Suspend", style: "destructive", onPress: run }]);
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title="Approvals" subtitle="Check documents before approving" gradient={roleThemes.admin.gradient} />
      <FlatList
        data={loading || error ? [] : items}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={palette.indigo[600]} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <SegmentedTabs options={[{ value: "doctors", label: "Doctors" }, { value: "riders", label: "Riders" }, { value: "providers", label: "Ambulance" }, { value: "homecare", label: "Home care" }]} value={tab} onChange={setTab} gradient={roleThemes.admin.gradient} />
            <SegmentedTabs options={[{ value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }]} value={show} onChange={setShow} gradient={gradients.blue} />
            <Notice tone={message.tone}>{message.text}</Notice>
          </View>
        )}
        renderItem={({ item, index }) => {
          const approved = source.approved(item);
          return (
            <Card index={index}>
              <View style={styles.row}>
                {item.user?.profileImage || item.profileImage ? (
                  <Image source={{ uri: item.user?.profileImage || item.profileImage }} style={styles.avatar} accessibilityLabel="Profile photo" />
                ) : null}
                <View style={styles.flex}>
                  <AppText variant="bodyStrong">{source.title(item) || "Unnamed"}</AppText>
                  <AppText variant="caption" color={palette.slate[500]}>{source.details(item)}</AppText>
                </View>
                <Badge label={approved ? "Approved" : "Pending"} tone={approved ? "success" : "warning"} />
              </View>
              {item.user?.email ? <View style={styles.meta}><Mail size={13} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[600]}>{item.user.email}</AppText></View> : null}
              {item.user?.createdAt ? <AppText variant="caption" color={palette.slate[400]}>Registered {formatDate(item.user.createdAt)}</AppText> : null}
              {item.license ? null : (
                <View style={styles.meta}>
                  <FileWarning size={13} color={palette.amber[500]} />
                  <AppText variant="small" color={palette.amber[900]}>Licence document not uploaded yet</AppText>
                </View>
              )}
              <View style={styles.actions}>
                {approved ? (
                  <Button title="Suspend" icon={Ban} size="sm" variant="secondary" fullWidth={false} loading={busy === String(item._id)} onPress={() => toggle(item, false)} />
                ) : (
                  <Button title={source.approveLabel} icon={tab === "doctors" ? BadgeCheck : UserCheck} size="sm" gradient={gradients.teal} fullWidth={false} loading={busy === String(item._id)} onPress={() => toggle(item, true)} />
                )}
                {item.license && item.user?._id ? (
                  <Button
                    title="View licence"
                    icon={FileCheck2}
                    size="sm"
                    variant="secondary"
                    fullWidth={false}
                    onPress={() => openProtectedFile(`/admin/users/${item.user._id}/license/file`, token, item.license.fileName)
                      .catch((err) => setMessage({ tone: "error", text: err.message }))}
                  />
                ) : null}
                {item.user?.mobile ? <Button title="Call" icon={Phone} size="sm" variant="secondary" fullWidth={false} onPress={() => Linking.openURL(`tel:${item.user.mobile}`)} /> : null}
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={UserCheck} title={show === "pending" ? "Nothing waiting" : "No approved accounts"} message="New registrations will appear here." gradient={roleThemes.admin.gradient} />
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 40 },
  header: { gap: 10, marginBottom: 12 },
  gap: { height: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: palette.slate[100] },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});

export default AdminApprovalsScreen;
