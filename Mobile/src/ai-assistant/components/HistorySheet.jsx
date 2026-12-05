import { useState } from "react";
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Check, MessageSquare, Pencil, Phone, Search, SquarePen, Trash2, X } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { fonts, palette, radius } from "@/theme";
import { TRIAGE } from "../triage";
import { groupByDate } from "../useChatHistory";

const HistoryItem = ({ item, active, onOpen, onRename, onDelete }) => {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const triage = TRIAGE[item.lastTriage];

  const save = () => {
    setEditing(false);
    if (title.trim() && title.trim() !== item.title) onRename(item.id, title.trim());
    else setTitle(item.title);
  };

  const confirmDelete = () => Alert.alert("Delete this chat?", item.title, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => onDelete(item.id) },
  ]);

  if (editing) {
    return (
      <View style={[styles.item, styles.itemActive]}>
        <TextInput
          autoFocus
          value={title}
          maxLength={120}
          onChangeText={setTitle}
          onSubmitEditing={save}
          style={styles.renameInput}
          accessibilityLabel="Conversation title"
        />
        <PressableScale onPress={save} style={styles.iconBtn} accessibilityLabel="Save title"><Check size={16} color={palette.white} /></PressableScale>
      </View>
    );
  }

  return (
    <View style={[styles.item, active && styles.itemActive]}>
      {triage ? <View style={[styles.triageDot, { backgroundColor: triage.bar }]} /> : null}
      <Pressable onPress={() => onOpen(item.id)} style={styles.itemTitle} accessibilityRole="button" accessibilityLabel={`Open ${item.title}`}>
        <AppText numberOfLines={1} style={styles.itemText}>{item.title}</AppText>
      </Pressable>
      <PressableScale onPress={() => setEditing(true)} style={styles.iconBtn} accessibilityLabel={`Rename ${item.title}`}><Pencil size={14} color={palette.slate[400]} /></PressableScale>
      <PressableScale onPress={confirmDelete} style={styles.iconBtn} accessibilityLabel={`Delete ${item.title}`}><Trash2 size={14} color={palette.slate[400]} /></PressableScale>
    </View>
  );
};

// Past conversations, like the website's sidebar: new chat, search, grouped by date, rename and delete.
const HistorySheet = ({ visible, onClose, items, activeId, onNew, onOpen, onRename, onDelete, signedIn }) => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const filtered = query.trim() ? items.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase())) : items;
  const groups = groupByDate(filtered);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close history" />
        <View style={[styles.sheet, { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 12) }]} accessibilityLabel="Chat history">
          <View style={styles.headRow}>
            <PressableScale onPress={onNew} style={styles.newChat} accessibilityLabel="New chat">
              <SquarePen size={17} color={palette.white} />
              <AppText style={styles.newChatText}>New chat</AppText>
            </PressableScale>
            <PressableScale onPress={onClose} style={styles.iconBtn} accessibilityLabel="Close history"><X size={18} color={palette.slate[400]} /></PressableScale>
          </View>

          <View style={styles.search}>
            <Search size={15} color={palette.slate[400]} />
            <TextInput value={query} onChangeText={setQuery} placeholder="Search chats" placeholderTextColor={palette.slate[500]} style={styles.searchInput} accessibilityLabel="Search chats" />
          </View>

          <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
            {groups.length === 0 ? (
              <View style={styles.empty}>
                <MessageSquare size={15} color={palette.slate[500]} />
                <AppText variant="small" color={palette.slate[500]}>{query ? "No matching chats" : "Your chats will appear here"}</AppText>
              </View>
            ) : groups.map(([label, list]) => (
              <View key={label} style={styles.group}>
                <AppText variant="caption" color={palette.slate[500]} style={styles.groupLabel}>{label}</AppText>
                {list.map((item) => (
                  <HistoryItem key={item.id} item={item} active={item.id === activeId} onOpen={onOpen} onRename={onRename} onDelete={onDelete} />
                ))}
              </View>
            ))}
          </ScrollView>

          <View style={styles.foot}>
            <PressableScale onPress={() => Linking.openURL("tel:112")} style={styles.sos} accessibilityLabel="Emergency? Call 112">
              <Phone size={14} color={palette.white} />
              <AppText style={styles.sosText}>Emergency? Call 112</AppText>
            </PressableScale>
            {!signedIn ? (
              <AppText variant="caption" color={palette.slate[400]}>
                <AppText variant="caption" color={palette.violet[500]} onPress={() => { onClose(); router.push("/login"); }}>Sign in</AppText> to keep chats on every device and use your health profile.
              </AppText>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, flexDirection: "row-reverse", backgroundColor: "rgba(2,6,23,0.5)" },
  sheet: { width: "82%", maxWidth: 340, backgroundColor: palette.slate[950], paddingHorizontal: 12 },
  headRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  newChat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 11, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.08)" },
  newChatText: { fontFamily: fonts.bold, fontSize: 14, color: palette.white },
  search: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: "rgba(255,255,255,0.05)", borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" },
  searchInput: { flex: 1, paddingVertical: 9, fontFamily: fonts.medium, fontSize: 14, color: palette.white },
  list: { paddingVertical: 10 },
  empty: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 20 },
  group: { marginBottom: 10 },
  groupLabel: { paddingHorizontal: 10, paddingBottom: 4, paddingTop: 6 },
  item: { flexDirection: "row", alignItems: "center", borderRadius: radius.sm, paddingLeft: 10 },
  itemActive: { backgroundColor: "rgba(255,255,255,0.14)" },
  triageDot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  itemTitle: { flex: 1, paddingVertical: 10 },
  itemText: { fontFamily: fonts.medium, fontSize: 14, color: palette.slate[200] },
  iconBtn: { padding: 8 },
  renameInput: { flex: 1, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, backgroundColor: palette.slate[900], borderWidth: 1, borderColor: palette.violet[500], color: palette.white, fontFamily: fonts.medium, fontSize: 14 },
  foot: { gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)" },
  sos: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.md, backgroundColor: palette.red[600] },
  sosText: { fontFamily: fonts.bold, fontSize: 13, color: palette.white },
});

export default HistorySheet;
