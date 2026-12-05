import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { palette, radius } from "@/theme";
import AppText from "./AppText";
import PressableScale from "./PressableScale";

// A panel that slides up from the bottom (filters, reschedule…). `footer` stays pinned under the content.
const BottomSheet = ({ visible, onClose, title, subtitle, children, footer }) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]} accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.head}>
            <View style={styles.flex}>
              <AppText variant="h3">{title}</AppText>
              {subtitle ? <AppText variant="small" color={palette.slate[500]}>{subtitle}</AppText> : null}
            </View>
            <PressableScale onPress={onClose} style={styles.close} accessibilityLabel="Close">
              <X size={18} color={palette.slate[600]} />
            </PressableScale>
          </View>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(2,6,23,0.55)" },
  sheet: { maxHeight: "85%", backgroundColor: palette.white, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl },
  handle: { alignSelf: "center", width: 42, height: 5, borderRadius: 3, backgroundColor: palette.slate[200], marginTop: 10 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: palette.slate[100] },
  body: { paddingHorizontal: 20, paddingVertical: 12, gap: 18 },
  footer: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.slate[100] },
});

export default BottomSheet;
