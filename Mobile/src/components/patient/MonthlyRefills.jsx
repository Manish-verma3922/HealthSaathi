import { useCallback, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { CalendarClock, Pause, Play, Repeat, ShoppingCart, SkipForward, Trash2 } from "lucide-react-native";
import { AppText, Button, Card, Notice, OptionChips } from "@/components/ui";
import { api } from "@/api/client";
import { toCartItem, useCart } from "@/context/CartContext";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { gradients, palette } from "@/theme";
import { formatDate } from "@/utils/format";

const EVERY = [15, 30, 45, 60, 90].map((days) => ({ value: days, label: `${days} days` }));

// "Repeat this order regularly" on a delivered order (BP, sugar, thyroid medicines…).
export const RepeatOrderButton = ({ order, onCreated }) => {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [everyDays, setEveryDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const save = async () => {
    setBusy(true);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await api.post("/repeat-orders", { orderId: order._id, everyDays }, { token });
      setMessage({ tone: "success", text: result.message });
      setOpen(false);
      onCreated?.();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.box}>
      {open ? (
        <Card>
          <OptionChips label="Remind me to reorder every" options={EVERY} value={everyDays} onChange={setEveryDays} />
          <Button title="Save monthly refill" icon={Repeat} loading={busy} onPress={save} />
          <Button title="Cancel" variant="ghost" onPress={() => setOpen(false)} />
        </Card>
      ) : (
        <Button title="Repeat this order regularly" icon={Repeat} variant="secondary" onPress={() => setOpen(true)} />
      )}
      <Notice tone={message.tone}>{message.text}</Notice>
    </View>
  );
};

// The patient's monthly refills, with one-tap "Reorder now" that fills the cart.
const MonthlyRefills = ({ highlighted }) => {
  const router = useRouter();
  const { token } = useAuth();
  const { replaceItems } = useCart();
  const { data, reload } = useApi("/repeat-orders");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "info", text: "" });
  const plans = data?.plans ?? [];
  // A plan made on the order screen shows up when the patient comes back here.
  useFocusEffect(useCallback(() => {
    reload();
  }, [reload]));

  const run = async (plan, task) => {
    setBusy(plan._id);
    setMessage({ tone: "info", text: "" });
    try {
      const result = await task();
      if (result?.message) setMessage({ tone: "success", text: result.message });
      await reload();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy("");
    }
  };

  const reorder = (plan) => run(plan, async () => {
    const { available, missing } = await api.post(`/repeat-orders/${plan._id}/reorder`, {}, { token });
    if (!available.length) throw new Error("None of these medicines is in stock at the pharmacy right now. Search for them in Medicines.");
    replaceItems(available.map(({ medicine, quantity }) => ({ ...toCartItem(medicine), quantity })));
    if (missing.length) Alert.alert("Some medicines are out of stock", `${missing.join(", ")} could not be added. Search for them in Medicines.`);
    router.push("/patient/cart");
    return null;
  });
  const remove = (plan) => Alert.alert("Remove this monthly refill?", "You will stop getting reminders for it.", [
    { text: "Keep", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: () => run(plan, () => api.delete(`/repeat-orders/${plan._id}`, { token })) },
  ]);

  if (!plans.length) return null;
  return (
    <Card>
      <View style={styles.row}><Repeat size={18} color={palette.indigo[600]} /><AppText variant="h3">Monthly refills</AppText></View>
      <AppText variant="small" color={palette.slate[600]}>We remind you 2 days before each refill. Tap “Reorder now” to fill your cart.</AppText>
      <Notice tone={message.tone}>{message.text}</Notice>
      {plans.map((plan) => (
        <View key={plan._id} style={[styles.plan, highlighted === plan._id && styles.highlight, !plan.isActive && styles.paused]}>
          <AppText variant="bodyStrong">{plan.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</AppText>
          <View style={styles.row}>
            <CalendarClock size={14} color={palette.slate[500]} />
            <AppText variant="caption" color={palette.slate[600]} style={styles.flex}>
              {`Every ${plan.everyDays} days · ${plan.pharmacyName}${plan.isActive ? ` · next on ${formatDate(plan.nextDueOn)}` : " · paused"}`}
            </AppText>
          </View>
          {plan.isActive ? <Button title="Reorder now" icon={ShoppingCart} size="sm" gradient={gradients.indigo} loading={busy === plan._id} onPress={() => reorder(plan)} /> : null}
          <View style={styles.actions}>
            {plan.isActive ? <Button title="Skip" icon={SkipForward} size="sm" variant="ghost" fullWidth={false} onPress={() => run(plan, () => api.patch(`/repeat-orders/${plan._id}`, { skip: true }, { token }))} /> : null}
            <Button title={plan.isActive ? "Pause" : "Resume"} icon={plan.isActive ? Pause : Play} size="sm" variant="ghost" fullWidth={false} onPress={() => run(plan, () => api.patch(`/repeat-orders/${plan._id}`, { isActive: !plan.isActive }, { token }))} />
            <Button title="Remove" icon={Trash2} size="sm" variant="ghost" fullWidth={false} onPress={() => remove(plan)} />
          </View>
          <OptionChips options={EVERY} value={plan.everyDays} onChange={(everyDays) => run(plan, () => api.patch(`/repeat-orders/${plan._id}`, { everyDays }, { token }))} />
        </View>
      ))}
    </Card>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  box: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  plan: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.slate[100] },
  highlight: { borderTopColor: palette.indigo[400], borderTopWidth: 2 },
  paused: { opacity: 0.7 },
});

export default MonthlyRefills;
