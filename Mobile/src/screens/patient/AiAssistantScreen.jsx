import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Linking, Platform, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bot, Phone, RotateCcw, Send, Stethoscope } from "lucide-react-native";
import { AppText, Badge, Button, HeaderIconButton, Notice, PressableScale, ScreenHeader } from "@/components/ui";
import SaathiOrb from "@/components/ai/SaathiOrb";
import VoiceSearchButton from "@/components/search/VoiceSearchButton";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";
import { fonts, gradients, palette, radius } from "@/theme";

// Symptom chat with the backend's own assistant (works without any paid AI key).
// Signed-in users' chats live in their account; a guest's chat is remembered on this phone.
const GUEST_KEY = "healthSaathi.aiGuest";
const SUGGESTIONS = ["I have fever and headache since 2 days", "Mujhe pet mein dard hai", "What is a normal blood pressure?", "Cough and sore throat"];

const TRIAGE = {
  emergency: { label: "Emergency — call 108 / 112", tone: "danger" },
  see_doctor_today: { label: "See a doctor today", tone: "warning" },
  see_doctor_soon: { label: "See a doctor soon", tone: "info" },
  self_care: { label: "Self-care may help", tone: "success" },
};

const AiAssistantScreen = () => {
  const router = useRouter();
  const { q } = useLocalSearchParams();
  const askedRef = useRef(false);
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const listRef = useRef(null);
  const [session, setSession] = useState(null);
  const [guestToken, setGuestToken] = useState(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const options = useCallback((guest = guestToken) => ({
    token: token ?? undefined,
    ...(!token && guest ? { headers: { "x-ai-guest-token": guest } } : {}),
  }), [token, guestToken]);

  const startNew = useCallback(async () => {
    setError("");
    try {
      const result = await api.post("/ai-assistant/sessions", {}, { token: token ?? undefined });
      setSession(result.session);
      if (!token) {
        setGuestToken(result.guestToken);
        await AsyncStorage.setItem(GUEST_KEY, JSON.stringify({ id: result.session._id, guestToken: result.guestToken }));
      }
      return result.session;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }, [token]);

  // Resume the latest conversation (account) or the one saved on this phone (guest).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (token) {
          const { sessions } = await api.get("/ai-assistant/sessions", { token });
          if (sessions?.[0]) {
            const { session: latest } = await api.get(`/ai-assistant/sessions/${sessions[0]._id}`, { token });
            if (!cancelled) setSession(latest);
            return;
          }
        } else {
          const saved = JSON.parse((await AsyncStorage.getItem(GUEST_KEY)) || "null");
          if (saved?.id) {
            const { session: resumed } = await api.get(`/ai-assistant/sessions/${saved.id}`, { headers: { "x-ai-guest-token": saved.guestToken } });
            if (!cancelled) {
              setGuestToken(saved.guestToken);
              setSession(resumed);
            }
            return;
          }
        }
      } catch {
        // Start fresh below.
      }
      if (!cancelled) setSession({ messages: [] });
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const send = async (value = text) => {
    const message = value.trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    setText("");
    try {
      let current = session?._id ? session : await startNew();
      if (!current) throw new Error("Could not start a conversation.");
      // Show the user's message right away.
      setSession((prev) => ({ ...current, messages: [...(prev?.messages ?? []), { _id: `local-${Date.now()}`, role: "user", text: message }] }));
      const guest = !token ? (await AsyncStorage.getItem(GUEST_KEY).then((raw) => JSON.parse(raw || "null")?.guestToken)) : null;
      const result = await api.post(`/ai-assistant/sessions/${current._id}/messages`, { text: message }, options(guest ?? guestToken));
      setSession((prev) => ({
        ...prev,
        lastTriage: result.lastTriage,
        messages: [...(prev?.messages ?? []).filter((item) => !String(item._id).startsWith("local-")), result.userMessage, result.assistantMessage],
      }));
    } catch (err) {
      setError(err.message);
      setText(message);
    } finally {
      setSending(false);
    }
  };

  // A question tapped on the home screen (?q=…) is sent as soon as the chat is ready.
  useEffect(() => {
    if (session === null || !q || askedRef.current) return;
    askedRef.current = true;
    send(String(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send once per opened screen
  }, [session, q]);

  const messages = session?.messages ?? [];
  const triage = TRIAGE[session?.lastTriage];

  return (
    <View style={styles.flex}>
      <ScreenHeader
        title="Saathi AI"
        subtitle="Your health assistant · Hindi or English"
        gradient={gradients.emerald}
        right={<HeaderIconButton icon={RotateCcw} label="New conversation" onPress={() => { setSession({ messages: [] }); AsyncStorage.removeItem(GUEST_KEY).catch(() => {}); }} />}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {triage ? (
          <View style={styles.triage}>
            <Badge label={triage.label} tone={triage.tone} />
            {session.lastTriage === "emergency" ? (
              <Button title="Call 108" icon={Phone} size="sm" fullWidth={false} gradient={gradients.red} onPress={() => Linking.openURL("tel:108")} />
            ) : (
              <Button title="Find a doctor" icon={Stethoscope} size="sm" variant="secondary" fullWidth={false} onPress={() => router.push("/patient/doctors")} />
            )}
          </View>
        ) : null}
        {session === null ? <ActivityIndicator style={styles.loading} color={palette.emerald[600]} /> : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item, index) => String(item._id ?? index)}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={(
              <View style={styles.welcome}>
                <SaathiOrb size={88} style={styles.orb} />
                <AppText variant="h3" align="center">Namaste! How can I help?</AppText>
                <AppText variant="small" color={palette.slate[500]} align="center">I can guide you on symptoms and what to do next. I&apos;m not a doctor — in an emergency, call 108.</AppText>
                <View style={styles.suggestions}>
                  {SUGGESTIONS.map((item) => (
                    <PressableScale key={item} onPress={() => send(item)} style={styles.suggestion}>
                      <AppText variant="small" color={palette.emerald[700]}>{item}</AppText>
                    </PressableScale>
                  ))}
                </View>
              </View>
            )}
            renderItem={({ item }) => {
              const own = item.role === "user";
              return (
                <Animated.View entering={FadeInUp.duration(250)} style={[styles.bubbleRow, own && styles.bubbleRowOwn]}>
                  {!own ? <LinearGradient colors={[palette.indigo[500], palette.cyan[500], palette.emerald[500]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}><Bot size={15} color={palette.white} /></LinearGradient> : null}
                  <View style={[styles.bubble, own ? styles.bubbleOwn : styles.bubbleBot]}>
                    <AppText variant="body" color={own ? palette.white : palette.slate[800]}>{item.text}</AppText>
                  </View>
                </Animated.View>
              );
            }}
            ListFooterComponent={sending ? <ActivityIndicator style={styles.typing} color={palette.emerald[600]} /> : null}
          />
        )}
        <Notice tone="error" style={styles.notice}>{error}</Notice>
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Type your symptoms…"
            placeholderTextColor={palette.slate[400]}
            multiline
            style={styles.input}
            accessibilityLabel="Message to assistant"
          />
          <VoiceSearchButton onResult={(spoken) => setText((current) => (current ? `${current} ${spoken}` : spoken))} />
          <PressableScale onPress={() => send()} disabled={sending || !text.trim()} accessibilityLabel="Send" style={[styles.send, !text.trim() && styles.sendOff]}>
            <Send size={18} color={palette.white} />
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: 40 },
  triage: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: palette.white, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  list: { padding: 16, gap: 10, flexGrow: 1 },
  welcome: { alignItems: "center", gap: 10, paddingTop: 30 },
  orb: { marginBottom: 8 },
  suggestions: { gap: 8, alignSelf: "stretch", marginTop: 10 },
  suggestion: { padding: 12, borderRadius: radius.lg, backgroundColor: palette.emerald[50], borderWidth: 1, borderColor: "#a7f3d0" },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  bubbleRowOwn: { justifyContent: "flex-end" },
  avatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: palette.emerald[50], alignItems: "center", justifyContent: "center" },
  bubble: { maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  bubbleOwn: { backgroundColor: palette.emerald[600], borderBottomRightRadius: 6 },
  bubbleBot: { backgroundColor: palette.white, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: palette.slate[100] },
  typing: { marginTop: 8, alignSelf: "flex-start", marginLeft: 36 },
  notice: { marginHorizontal: 16 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 10, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.slate[100] },
  input: { flex: 1, maxHeight: 120, minHeight: 44, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, borderRadius: 22, backgroundColor: palette.slate[50], fontFamily: fonts.medium, fontSize: 15, color: palette.slate[900] },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: palette.emerald[600] },
  sendOff: { opacity: 0.5 },
});

export default AiAssistantScreen;
