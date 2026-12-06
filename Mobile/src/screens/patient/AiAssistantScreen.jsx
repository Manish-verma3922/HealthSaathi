import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowUp, Baby, Check, Flame, GraduationCap, History, Pill, ShieldCheck, SquarePen, Thermometer, Volume2, VolumeX } from "lucide-react-native";
import { AppText, HeaderIconButton, Notice, PressableScale, ScreenHeader } from "@/components/ui";
import SaathiOrb from "@/components/ai/SaathiOrb";
import VoiceSearchButton from "@/components/search/VoiceSearchButton";
import { useAuth } from "@/context/useAuth";
import { aiApi } from "@/ai-assistant/api";
import { TRIAGE } from "@/ai-assistant/triage";
import { useChatHistory } from "@/ai-assistant/useChatHistory";
import { canSpeak, speak, stopSpeaking } from "@/ai-assistant/voice";
import ChatMessage, { BotAvatar } from "@/ai-assistant/components/ChatMessage";
import HistorySheet from "@/ai-assistant/components/HistorySheet";
import PatientDetails from "@/ai-assistant/components/PatientDetails";
import { fonts, gradients, palette, radius } from "@/theme";

// Same starters as the website's assistant.
const SUGGESTIONS = [
  { icon: Thermometer, tint: palette.rose[600], bg: palette.rose[50], title: "Bukhar aur badan dard", text: "Mujhe 2 din se bukhar aur badan dard hai" },
  { icon: Flame, tint: palette.amber[500], bg: palette.amber[50], title: "Khane ke baad jalan", text: "Khana khane ke baad seene mein jalan hoti hai" },
  { icon: Pill, tint: palette.indigo[600], bg: palette.indigo[50], title: "Dawa ki jaankari", text: "Dolo 650 kis kaam aati hai aur iske side effects kya hain?" },
  { icon: Baby, tint: palette.teal[600], bg: palette.emerald[50], title: "Bacche ko loose motion", text: "Mere 5 saal ke bacche ko loose motion ho rahe hain" },
];

// What the assistant can help with, shown on the empty screen.
const ABILITIES = ["Lakshan se andaza", "Dawa aur dose", "Gharelu dekhbhaal", "Kab doctor/hospital jaayein"];

const modeLabel = (status) => (status?.mode === "ai" ? "Claude" : status?.mode === "local" ? "Local AI" : status?.model ? "Trained" : "Basic");

// Saathi AI: the website's assistant on the phone — chat history, who-is-it-for details, tap-to-answer
// questions, a full assessment card (urgency, likely cause, medicines, tests, doctors) and feedback.
const AiAssistantScreen = () => {
  const { q } = useLocalSearchParams();
  const { token, user } = useAuth();
  const insets = useSafeAreaInsets();
  const history = useChatHistory(token);
  const listRef = useRef(null);
  const askedRef = useRef(false);
  const [status, setStatus] = useState(null);
  const [session, setSession] = useState(null);
  const [details, setDetails] = useState({ forSelf: true });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  // The answer that just arrived is typed out; older ones show at once.
  const [animateId, setAnimateId] = useState(null);
  // True while an answer to a spoken question is being read aloud.
  const [speaking, setSpeaking] = useState(false);

  const messages = session?.messages ?? [];
  const guestToken = session ? history.guestTokenFor(session._id) : null;

  useEffect(() => {
    aiApi.status().then(setStatus).catch(() => setStatus(null));
  }, []);

  // Never keep talking after the screen is left.
  useEffect(() => stopSpeaking, []);

  const quiet = () => {
    stopSpeaking();
    setSpeaking(false);
  };

  // An answer to a spoken question is also read aloud; a typed question gets a text answer only.
  const sayAnswer = (answer) => {
    if (speak(answer?.text, { onEnd: () => setSpeaking(false) })) setSpeaking(true);
  };

  const newChat = () => {
    quiet();
    setSession(null);
    setDetails({ forSelf: true });
    setError("");
    setHistoryOpen(false);
  };

  const openChat = async (id) => {
    setError("");
    setHistoryOpen(false);
    try {
      const { session: loaded } = await aiApi.getSession(id, token, history.guestTokenFor(id));
      setAnimateId(null);
      setSession(loaded);
    } catch (requestError) {
      if (requestError.status === 404) history.remove(id);
      setError(requestError.message);
    }
  };

  const renameChat = async (id, title) => {
    try {
      await aiApi.rename(id, title, token, history.guestTokenFor(id));
      history.upsert({ id, title, updatedAt: history.items.find((item) => item.id === id)?.updatedAt });
      if (session?._id === id) setSession((current) => ({ ...current, title }));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const deleteChat = async (id) => {
    try {
      await aiApi.remove(id, token, history.guestTokenFor(id));
    } catch (requestError) {
      if (requestError.status !== 404) {
        setError(requestError.message);
        return;
      }
    }
    history.remove(id);
    if (session?._id === id) newChat();
  };

  const send = async (value = text, { spoken = false } = {}) => {
    const message = String(value).trim();
    if (!message || busy) return;
    quiet();
    setError("");
    setBusy(true);
    setText("");
    let current = session;
    let currentGuestToken = guestToken;
    const pending = { _id: "pending", role: "user", text: message };
    try {
      if (!current) {
        const created = await aiApi.createSession(details, token);
        current = { ...created.session, messages: created.session.messages ?? [] };
        currentGuestToken = created.guestToken || null;
        history.upsert({ id: current._id, title: message.slice(0, 80), ...(currentGuestToken && { guestToken: currentGuestToken }) });
      }
      setSession({ ...current, messages: [...current.messages, pending] });
      const result = await aiApi.send(current._id, message, token, currentGuestToken);
      const title = current.messages.length ? current.title : message.slice(0, 80);
      setAnimateId(result.assistantMessage._id);
      setSession({ ...current, title, lastTriage: result.lastTriage, messages: [...current.messages, result.userMessage, result.assistantMessage] });
      history.upsert({ id: current._id, title, lastTriage: result.lastTriage });
      if (spoken) sayAnswer(result.assistantMessage);
    } catch (requestError) {
      setError(requestError.message);
      setText(message);
      if (current) setSession({ ...current, messages: current.messages.filter((m) => m._id !== pending._id) });
    } finally {
      setBusy(false);
    }
  };

  // A question tapped on the home screen (?q=…) is sent once the conversation list is ready.
  useEffect(() => {
    if (!q || askedRef.current || !history.loaded) return;
    askedRef.current = true;
    send(String(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send once per opened screen
  }, [q, history.loaded]);

  const regenerate = async () => {
    if (!session || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await aiApi.regenerate(session._id, token, guestToken);
      setAnimateId(result.assistantMessage._id);
      setSession((current) => ({ ...current, lastTriage: result.lastTriage, messages: [...current.messages.slice(0, -1), result.assistantMessage] }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const giveFeedback = async (messageId, helpful, comment = "") => {
    try {
      const { feedback } = await aiApi.feedback(session._id, messageId, { helpful, comment }, token, guestToken);
      setSession((current) => ({ ...current, messages: current.messages.map((m) => (m._id === messageId ? { ...m, feedback } : m)) }));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const triage = session?.lastTriage && TRIAGE[session.lastTriage];
  const TriageIcon = triage?.icon;
  const firstName = user?.fullName?.split(" ")[0];

  const welcome = (
    <View style={styles.welcome}>
      <SaathiOrb size={84} />
      <AppText variant="h2" align="center" style={styles.mt14}>Namaste{firstName ? `, ${firstName}` : ""}! 🙏</AppText>
      <AppText variant="bodyStrong" align="center" color={palette.slate[700]}>Aaj aapko kya takleef hai?</AppText>
      <View style={styles.abilities}>
        {ABILITIES.map((item) => (
          <View key={item} style={styles.ability}>
            <Check size={12} color={palette.emerald[500]} />
            <AppText variant="caption" color={palette.slate[600]}>{item}</AppText>
          </View>
        ))}
      </View>
      <PatientDetails value={details} onChange={setDetails} signedIn={Boolean(token)} />
      <AppText variant="eyebrow" color={palette.slate[400]} style={styles.pickLabel}>Ya inme se chuniye</AppText>
      <View style={styles.suggestions}>
        {SUGGESTIONS.map((item) => (
          <PressableScale key={item.title} disabled={busy} onPress={() => send(item.text)} style={styles.suggestion} accessibilityLabel={item.title}>
            <View style={[styles.suggestionIcon, { backgroundColor: item.bg }]}><item.icon size={19} color={item.tint} /></View>
            <View style={styles.flex}>
              <AppText variant="label">{item.title}</AppText>
              <AppText variant="caption" color={palette.slate[500]} numberOfLines={1}>{item.text}</AppText>
            </View>
          </PressableScale>
        ))}
      </View>
      {status?.learnedConditions > 0 ? (
        <View style={styles.learned}>
          <GraduationCap size={14} color={palette.violet[600]} />
          <AppText variant="caption" color={palette.violet[600]}>Health Saathi doctors ke {status.casesLearned} consultations se seekha hua</AppText>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Saathi AI"
        subtitle={`${modeLabel(status)} · Aapka health saathi · 24×7`}
        gradient={gradients.emerald}
        right={(
          <View style={styles.headerActions}>
            <HeaderIconButton icon={History} label="Chat history" onPress={() => setHistoryOpen(true)} />
            <HeaderIconButton icon={SquarePen} label="New chat" onPress={newChat} />
          </View>
        )}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {triage ? (
          <Animated.View entering={FadeIn.duration(300)} style={[styles.triage, { backgroundColor: triage.bar }]}>
            <TriageIcon size={16} color={triage.text} />
            <AppText variant="label" color={triage.text} style={styles.flex}>{triage.label}</AppText>
          </Animated.View>
        ) : null}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item, index) => String(item._id ?? index)}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => { if (messages.length) listRef.current?.scrollToEnd({ animated: true }); }}
          ListEmptyComponent={welcome}
          renderItem={({ item, index }) => (
            <ChatMessage
              message={item}
              isLast={index === messages.length - 1}
              animate={item._id === animateId}
              onFeedback={giveFeedback}
              onRegenerate={regenerate}
              onQuickReply={send}
              busy={busy}
            />
          )}
          ListFooterComponent={busy ? (
            <View style={styles.thinking} accessibilityLabel="Assistant is thinking">
              <BotAvatar />
              <View style={styles.thinkingBubble}>
                <ActivityIndicator size="small" color={palette.indigo[400]} />
                <AppText variant="small" color={palette.slate[500]}>Soch raha hoon…</AppText>
              </View>
            </View>
          ) : null}
        />
        {speaking ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.speaking}>
            <Volume2 size={16} color={palette.indigo[600]} />
            <AppText variant="label" color={palette.indigo[700]} style={styles.flex}>Jawab bol raha hoon…</AppText>
            <PressableScale onPress={quiet} accessibilityLabel="Stop speaking" style={styles.stopSpeaking}>
              <VolumeX size={15} color={palette.white} />
              <AppText variant="label" color={palette.white}>Roko</AppText>
            </PressableScale>
          </Animated.View>
        ) : null}
        <Notice tone="error" style={styles.notice}>{error}</Notice>
        <View style={[styles.composerWrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <View style={styles.composer}>
            <TextInput
              value={text}
              onChangeText={(value) => { if (speaking) quiet(); setText(value); }}
              placeholder="Apni takleef likhiye — kab se, kitni, aur kya kya ho raha hai…"
              placeholderTextColor={palette.slate[400]}
              multiline
              maxLength={2000}
              style={styles.input}
              accessibilityLabel="Message to assistant"
            />
            <VoiceSearchButton
              title="Bol kar poochein"
              label="Ask by voice"
              onStart={quiet}
              onResult={(spoken) => {
                const question = text.trim() ? `${text.trim()} ${spoken}` : spoken;
                if (busy) setText(question);
                else send(question, { spoken: canSpeak });
              }}
            />
            <PressableScale onPress={() => send()} disabled={busy || !text.trim()} accessibilityLabel="Send" style={[styles.send, (busy || !text.trim()) && styles.sendOff]}>
              {busy ? <ActivityIndicator size="small" color={palette.white} /> : <ArrowUp size={19} color={palette.white} />}
            </PressableScale>
          </View>
          <View style={styles.disclaimer}>
            <ShieldCheck size={12} color={palette.slate[400]} />
            <AppText variant="caption" color={palette.slate[400]} style={styles.flexShrink}>AI galti kar sakta hai aur doctor ki jagah nahi le sakta. Emergency mein 112 call karein.</AppText>
          </View>
        </View>
      </KeyboardAvoidingView>

      <HistorySheet
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        items={history.items}
        activeId={session?._id}
        onNew={newChat}
        onOpen={openChat}
        onRename={renameChat}
        onDelete={deleteChat}
        signedIn={Boolean(user)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.slate[50] },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  mt14: { marginTop: 14 },
  headerActions: { flexDirection: "row", gap: 6 },
  triage: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 9 },
  list: { padding: 16, gap: 18, flexGrow: 1 },
  welcome: { alignItems: "center", gap: 6, paddingTop: 10 },
  abilities: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 8, marginBottom: 14 },
  ability: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  pickLabel: { alignSelf: "flex-start", marginTop: 16 },
  suggestions: { alignSelf: "stretch", gap: 8, marginTop: 4 },
  suggestion: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  suggestionIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  learned: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 16 },
  thinking: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 18 },
  thinkingBubble: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, borderTopLeftRadius: 6, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  notice: { marginHorizontal: 16 },
  speaking: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginBottom: 6, paddingVertical: 6, paddingLeft: 12, paddingRight: 6, borderRadius: radius.full, backgroundColor: palette.indigo[50] },
  stopSpeaking: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full, backgroundColor: palette.indigo[600] },
  composerWrap: { paddingHorizontal: 12, paddingTop: 10, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.slate[100], gap: 6 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 6, padding: 6, paddingLeft: 14, borderRadius: 26, borderWidth: 1, borderColor: palette.slate[200], backgroundColor: palette.slate[50] },
  input: { flex: 1, maxHeight: 130, minHeight: 40, paddingTop: 10, paddingBottom: 10, fontFamily: fonts.medium, fontSize: 15, color: palette.slate[900] },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: palette.indigo[600] },
  sendOff: { backgroundColor: palette.slate[300] },
  disclaimer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
});

export default AiAssistantScreen;
