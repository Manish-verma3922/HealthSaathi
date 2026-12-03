import { useMemo, useState } from "react";
import { FlatList, Modal, RefreshControl, ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Minus, Pencil, Pill, Plus, X } from "lucide-react-native";
import { AppText, Badge, Button, Card, DateField, EmptyState, ErrorState, HeaderIconButton, LoadingState, Notice, OptionChips, PressableScale, ScreenHeader, SearchBar, TextField } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, palette, radius, roleThemes } from "@/theme";
import { rupees } from "@/utils/format";

const emptyForm = { name: "", brand: "", category: "", packSize: "", price: "", originalPrice: "", stockQuantity: "", prescriptionRequired: "no", gstRate: 12, composition: "", batchNumber: "", expiryDate: "", description: "" };

const StoreInventoryScreen = () => {
  const { token } = useAuth();
  const theme = roleThemes.medical_store;
  const { data, error, loading, refreshing, refresh, reload, setData } = useApi("/store/medicines");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const [editing, setEditing] = useState(null);
  const [now] = useState(() => Date.now());

  const medicines = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.medicines ?? []).filter((item) => !term || `${item.name} ${item.brand} ${item.category}`.toLowerCase().includes(term));
  }, [data, search]);
  const lowStock = (data?.medicines ?? []).filter((item) => item.isActive && item.stockQuantity <= 5).length;

  const replace = (medicine) => setData((prev) => ({ ...prev, medicines: prev.medicines.map((item) => (item._id === medicine._id ? medicine : item)) }));

  const run = async (key, task) => {
    setBusy(key);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await task();
      if (result?.medicine) replace(result.medicine);
      else await reload();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  if (error && /No pharmacy is linked/i.test(error)) {
    return (
      <View style={styles.flex}>
        <ScreenHeader title="Inventory" gradient={theme.gradient} back={false} />
        <EmptyState icon={Pill} title="Verification in progress" message={error} gradient={theme.gradient} />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Inventory"
        subtitle={data ? `${data.count} medicines${lowStock ? ` · ${lowStock} low on stock` : ""}` : "Medicines and stock"}
        gradient={theme.gradient}
        back={false}
        right={<HeaderIconButton icon={Plus} label="Add medicine" onPress={() => setEditing({ ...emptyForm })} />}
      />
      <FlatList
        data={loading || error ? [] : medicines}
        keyExtractor={(item) => String(item._id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
        ListHeaderComponent={(
          <View style={styles.header}>
            <SearchBar value={search} onChangeText={setSearch} placeholder="Search your medicines" delay={150} />
            <Notice tone={message.tone}>{message.text}</Notice>
          </View>
        )}
        renderItem={({ item, index }) => (
          <Card index={index} style={!item.isActive && styles.inactive}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText variant="bodyStrong" numberOfLines={1}>{item.name}</AppText>
                <AppText variant="caption" color={palette.slate[500]} numberOfLines={1}>{[item.brand, item.packSize, item.category, item.expiryDate && `Exp ${String(item.expiryDate).slice(0, 7)}`].filter(Boolean).join(" · ")}</AppText>
                {item.expiryDate && new Date(item.expiryDate).getTime() < now + 30 * 86_400_000 ? (
                  <Badge label={new Date(item.expiryDate).getTime() <= now ? "Expired" : "Expiring soon"} tone={new Date(item.expiryDate).getTime() <= now ? "danger" : "warning"} />
                ) : null}
              </View>
              <PressableScale onPress={() => setEditing({ ...item, price: String(item.price), originalPrice: String(item.originalPrice ?? ""), stockQuantity: String(item.stockQuantity), prescriptionRequired: item.prescriptionRequired ? "yes" : "no", gstRate: item.gstRate ?? 12, composition: item.composition ?? "", batchNumber: item.batchNumber ?? "", expiryDate: item.expiryDate ? String(item.expiryDate).slice(0, 10) : "" })} accessibilityLabel={`Edit ${item.name}`} style={styles.iconBtn}>
                <Pencil size={16} color={palette.slate[500]} />
              </PressableScale>
            </View>
            <View style={styles.row}>
              <AppText style={styles.price}>{rupees(item.price)}</AppText>
              {item.prescriptionRequired ? <Badge label="Rx" tone="warning" /> : null}
              <Badge label={item.stockQuantity <= 0 ? "Out of stock" : `${item.stockQuantity} in stock`} tone={item.stockQuantity <= 0 ? "danger" : item.stockQuantity <= 5 ? "warning" : "success"} />
            </View>
            <View style={styles.row}>
              <View style={styles.stock}>
                {[-10, -1, 1, 10].map((change) => (
                  <PressableScale
                    key={change}
                    haptic="selection"
                    disabled={Boolean(busy)}
                    onPress={() => run(`stock-${item._id}`, () => api.patch(`/store/medicines/${item._id}/stock`, { change }, { token }))}
                    accessibilityLabel={`${change > 0 ? "Add" : "Remove"} ${Math.abs(change)}`}
                    style={styles.stockBtn}
                  >
                    {change < 0 ? <Minus size={12} color={palette.emerald[700]} /> : <Plus size={12} color={palette.emerald[700]} />}
                    <AppText style={styles.stockText}>{Math.abs(change)}</AppText>
                  </PressableScale>
                ))}
              </View>
              <View style={styles.toggle}>
                <AppText variant="caption" color={palette.slate[500]}>{item.isActive ? "Listed" : "Hidden"}</AppText>
                <Switch
                  value={item.isActive}
                  onValueChange={(value) => run(`active-${item._id}`, () => api.patch(`/store/medicines/${item._id}`, { isActive: value }, { token }))}
                  trackColor={{ true: palette.emerald[500], false: palette.slate[300] }}
                  accessibilityLabel={`Show ${item.name} to customers`}
                />
              </View>
            </View>
          </Card>
        )}
        ListEmptyComponent={
          loading ? <LoadingState /> :
          error ? <ErrorState message={error} onRetry={reload} /> :
          <EmptyState icon={Pill} title="No medicines yet" message="Add the medicines you sell so customers can order them." action="Add medicine" onAction={() => setEditing({ ...emptyForm })} gradient={theme.gradient} />
        }
      />
      {editing ? (
        <MedicineForm
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={async (payload) => {
            const result = editing._id
              ? await api.patch(`/store/medicines/${editing._id}`, payload, { token })
              : await api.post("/store/medicines", payload, { token });
            setEditing(null);
            setMessage({ tone: "success", text: result.message || "Saved." });
            reload();
          }}
        />
      ) : null}
    </View>
  );
};

const MedicineForm = ({ initial, onClose, onSave }) => {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = async () => {
    if (!form.name.trim() || !form.brand.trim() || !form.category.trim() || !form.price) return setError("Name, brand, category and price are required.");
    setSaving(true);
    setError("");
    try {
      await onSave({
        name: form.name.trim(),
        brand: form.brand.trim(),
        category: form.category.trim(),
        packSize: form.packSize.trim(),
        description: form.description.trim(),
        price: Number(form.price),
        ...(form.originalPrice ? { originalPrice: Number(form.originalPrice) } : {}),
        ...(form.stockQuantity !== "" ? { stockQuantity: Number(form.stockQuantity) } : {}),
        prescriptionRequired: form.prescriptionRequired === "yes",
        gstRate: Number(form.gstRate ?? 12),
        composition: (form.composition ?? "").trim(),
        batchNumber: (form.batchNumber ?? "").trim(),
        expiryDate: form.expiryDate || "",
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
    return undefined;
  };

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.flex}>
        <View style={styles.sheetHeader}>
          <AppText variant="h2">{initial._id ? "Edit medicine" : "Add medicine"}</AppText>
          <PressableScale onPress={onClose} accessibilityLabel="Close"><X size={22} color={palette.slate[600]} /></PressableScale>
        </View>
        <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
          <TextField label="Name" value={form.name} onChangeText={set("name")} placeholder="e.g. Paracetamol 650" />
          <TextField label="Brand" value={form.brand} onChangeText={set("brand")} />
          <TextField label="Category" value={form.category} onChangeText={set("category")} placeholder="e.g. Pain Relief" />
          <TextField label="Pack size (optional)" value={form.packSize} onChangeText={set("packSize")} placeholder="e.g. Strip of 15 tablets" />
          <View style={styles.twoCols}>
            <TextField style={styles.flex} label="Price (₹)" keyboardType="decimal-pad" value={form.price} onChangeText={set("price")} />
            <TextField style={styles.flex} label="MRP (₹)" keyboardType="decimal-pad" value={form.originalPrice} onChangeText={set("originalPrice")} />
          </View>
          {!initial._id ? <TextField label="Stock quantity" keyboardType="number-pad" value={form.stockQuantity} onChangeText={set("stockQuantity")} /> : null}
          <OptionChips label="Needs prescription?" options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]} value={form.prescriptionRequired} onChange={set("prescriptionRequired")} />
          <OptionChips label="GST rate (included in price)" options={[0, 5, 12, 18, 28].map((rate) => ({ value: rate, label: `${rate}%` }))} value={form.gstRate ?? 12} onChange={set("gstRate")} />
          <TextField label="Salt / composition (optional)" value={form.composition} onChangeText={set("composition")} placeholder="e.g. Paracetamol (650mg)" hint="Lets patients find cheaper medicines with the same salt." />
          <View style={styles.twoCols}>
            <TextField style={styles.flex} label="Batch no." value={form.batchNumber} onChangeText={set("batchNumber")} />
            <View style={styles.flex}><DateField label="Expiry date" value={form.expiryDate} onChange={set("expiryDate")} maximumDate={new Date(2040, 0, 1)} placeholder="Select expiry" /></View>
          </View>
          <TextField label="Description (optional)" multiline value={form.description} onChangeText={set("description")} />
          <Notice tone="error">{error}</Notice>
          <Button title="Save" gradient={roleThemes.medical_store.gradient} loading={saving} onPress={save} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, paddingBottom: 130 },
  header: { gap: 12, marginBottom: 12 },
  gap: { height: 12 },
  inactive: { opacity: 0.6 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, justifyContent: "space-between" },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: palette.slate[50] },
  price: { fontFamily: fonts.extrabold, fontSize: 17, color: palette.slate[900], marginRight: "auto" },
  stock: { flexDirection: "row", gap: 6 },
  stockBtn: { flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.full, backgroundColor: palette.emerald[50] },
  stockText: { fontFamily: fonts.bold, fontSize: 12, color: palette.emerald[700] },
  toggle: { flexDirection: "row", alignItems: "center", gap: 4 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  sheetBody: { padding: 16, gap: 14, paddingBottom: 60 },
  twoCols: { flexDirection: "row", gap: 10 },
});

export default StoreInventoryScreen;
