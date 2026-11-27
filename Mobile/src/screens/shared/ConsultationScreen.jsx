import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCheck, FileText, Paperclip, Send, Video } from "lucide-react-native";
import { AppText, Badge, ErrorState, LoadingState, Notice, PressableScale, ScreenHeader, HeaderIconButton } from "@/components/ui";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { useRealtimeEvent, useRealtimeRoom } from "@/realtime/useRealtime";
import { fonts, gradients, palette, radius } from "@/theme";
import { formatTime } from "@/utils/format";
import { openProtectedFile, pickDocument } from "@/utils/files";

// Patient ↔ doctor chat for one appointment (same API as the website's consultation room).
// Video / voice calls open the website's room inside the app (WebRTC needs a browser engine).
const ConsultationScreen = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { token, user, role } = useAuth();
  const insets = useSafeAreaInsets();
  const listRef = useRef(null);
  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [lastRead, setLastRead] = useState(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [sending, setSending] = useState(false);
  const lastIdRef = useRef("");

  const loadRoom = useCallback(async () => {
    try {
      const result = await api.get(`/consultations/${id}`, { token });
      setRoom(result.consultation);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    }
  }, [id, token]);

  const loadMessages = useCallback(async () => {
    try {
      const after = lastIdRef.current ? `?after=${lastIdRef.current}` : "";
      const result = await api.get(`/consultations/${id}/messages${after}`, { token });
      if (result.messages.length) {
        lastIdRef.current = String(result.messages[result.messages.length - 1]._id);
        setMessages((current) => {
          const seen = new Set(current.map((message) => String(message._id)));
          return [...current, ...result.messages.filter((message) => !seen.has(String(message._id)))];
        });
      }
      setLastRead(result.lastReadByOther);
    } catch {
      // A missed poll is retried on the next event or tick.
    }
  }, [id, token]);

  useEffect(() => {
    const tick = () => {
      loadRoom();
      loadMessages();
    };
    // Load now, then poll slowly; realtime pings make new messages instant in between.
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 8000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [loadRoom, loadMessages]);

  useRealtimeRoom("appointment", id);
  useRealtimeEvent(["consultation:message", "consultation:read"], loadMessages);
  useRealtimeEvent("consultation:call", loadRoom);

  const send = async (payload) => {
    setSending(true);
    setError("");
    try {
      await api.post(`/consultations/${id}/messages`, payload, { token });
      setText("");
      await loadMessages();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const attach = async () => {
    try {
      const file = await pickDocument();
      if (file) await send(file);
    } catch (err) {
      setError(err.message);
    }
  };

  const section = role === "doctor" ? "doctor" : "patient";
  const openCall = () => router.push(`/${section}/web?path=${encodeURIComponent(`/consultation/${id}`)}&title=${encodeURIComponent("Video consultation")}`);

  if (!room && !loadError) return <View style={styles.flex}><ScreenHeader title="Consultation" gradient={gradients.blue} /><LoadingState rows={3} /></View>;
  if (loadError && !room) return <View style={styles.flex}><ScreenHeader title="Consultation" gradient={gradients.blue} /><ErrorState message={loadError} onRetry={loadRoom} /></View>;

  const mine = (message) => String(message.sender) === String(user?._id);
  const lastReadId = lastRead ? String(lastRead) : "";

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title={room.other?.name ?? "Consultation"}
        subtitle={room.other?.subtitle}
        gradient={gradients.blue}
        right={room.canCall ? <HeaderIconButton icon={Video} label="Start video call" onPress={openCall} /> : null}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={0}>
        {room.status === "requested" && room.isInstant ? <Notice tone="info" style={styles.notice}>Waiting for the doctor to accept… You can type your symptoms meanwhile.</Notice> : null}
        {room.closedMessage ? <Notice tone="warning" style={styles.notice}>{room.closedMessage}</Notice> : null}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => String(item._id)}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={room.patientNote ? (
            <View style={styles.note}><AppText variant="caption" color={palette.slate[500]}>Reason for visit</AppText><AppText variant="small">{room.patientNote}</AppText></View>
          ) : null}
          ListEmptyComponent={<AppText variant="small" color={palette.slate[400]} align="center" style={styles.empty}>No messages yet. Say hello 👋</AppText>}
          renderItem={({ item }) => {
            const own = mine(item);
            return (
              <Animated.View entering={FadeInUp.duration(250)} style={[styles.bubbleRow, own && styles.bubbleRowOwn]}>
                <View style={[styles.bubble, own ? styles.bubbleOwn : styles.bubbleOther]}>
                  {item.kind === "file" ? (
                    <Pressable
                      onPress={() => openProtectedFile(`/consultations/${id}/files/${item._id}`, token, item.file?.fileName || "file").catch((err) => setError(err.message))}
                      style={styles.file}
                      accessibilityLabel={`Open ${item.file?.fileName}`}
                    >
                      <FileText size={18} color={own ? palette.white : palette.indigo[600]} />
                      <AppText variant="small" color={own ? palette.white : palette.indigo[700]} numberOfLines={1} style={styles.flexShrink}>{item.file?.fileName}</AppText>
                    </Pressable>
                  ) : null}
                  {item.text ? <AppText variant="body" color={own ? palette.white : palette.slate[800]}>{item.text}</AppText> : null}
                  <View style={styles.metaRow}>
                    <AppText style={[styles.time, own && styles.timeOwn]}>{formatTime(item.createdAt)}</AppText>
                    {own ? <CheckCheck size={13} color={item.readAt || (lastReadId && String(item._id) <= lastReadId) ? palette.cyan[300] : "rgba(255,255,255,0.6)"} /> : null}
                  </View>
                </View>
              </Animated.View>
            );
          }}
        />
        <Notice tone="error" style={styles.notice}>{error}</Notice>
        {room.canChat ? (
          <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <PressableScale onPress={attach} disabled={sending} accessibilityLabel="Attach a photo or PDF" style={styles.attach}>
              <Paperclip size={20} color={palette.slate[500]} />
            </PressableScale>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Type a message"
              placeholderTextColor={palette.slate[400]}
              multiline
              style={styles.input}
              accessibilityLabel="Message"
            />
            <PressableScale onPress={() => text.trim() && send({ text: text.trim() })} disabled={sending || !text.trim()} accessibilityLabel="Send message" style={[styles.send, !text.trim() && styles.sendOff]}>
              {sending ? <ActivityIndicator color={palette.white} size="small" /> : <Send size={18} color={palette.white} />}
            </PressableScale>
          </View>
        ) : (
          <View style={[styles.closed, { paddingBottom: Math.max(insets.bottom, 12) }]}><Badge status={room.status} /></View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  notice: { marginHorizontal: 16, marginTop: 10 },
  list: { padding: 16, gap: 8, flexGrow: 1 },
  note: { padding: 12, borderRadius: radius.lg, backgroundColor: palette.amber[50], marginBottom: 8, gap: 2 },
  empty: { marginTop: 40 },
  bubbleRow: { flexDirection: "row", justifyContent: "flex-start" },
  bubbleRowOwn: { justifyContent: "flex-end" },
  bubble: { maxWidth: "82%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, gap: 4 },
  bubbleOwn: { backgroundColor: palette.indigo[600], borderBottomRightRadius: 6 },
  bubbleOther: { backgroundColor: palette.white, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: palette.slate[100] },
  file: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaRow: { flexDirection: "row", alignItems: "center", alignSelf: "flex-end", gap: 4 },
  time: { fontFamily: fonts.medium, fontSize: 10.5, color: palette.slate[400] },
  timeOwn: { color: "rgba(255,255,255,0.7)" },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 10, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.slate[100] },
  attach: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: palette.slate[100] },
  input: { flex: 1, maxHeight: 120, minHeight: 42, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, borderRadius: 21, backgroundColor: palette.slate[50], fontFamily: fonts.medium, fontSize: 15, color: palette.slate[900] },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: palette.indigo[600] },
  sendOff: { opacity: 0.5 },
  closed: { alignItems: "center", paddingTop: 12, backgroundColor: palette.white },
});

export default ConsultationScreen;
