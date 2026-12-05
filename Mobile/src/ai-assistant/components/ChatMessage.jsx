import { useEffect, useState } from "react";
import { Share, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeInUp, useReducedMotion } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { RefreshCw, Share2, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { fonts, palette, radius } from "@/theme";
import AssessmentCard from "./AssessmentCard";
import QuickReplies from "./QuickReplies";

const inline = (line, color) => line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) => (
  part.startsWith("**") && part.endsWith("**")
    ? <AppText key={index} style={[styles.body, styles.bold, { color }]}>{part.slice(2, -2)}</AppText>
    : <AppText key={index} style={[styles.body, { color }]}>{part}</AppText>
));

// Light markdown: paragraphs, **bold**, and "- " / "1. " lists (same rules as the website).
export const RichText = ({ text, color = palette.slate[800] }) => {
  const blocks = [];
  for (const line of String(text ?? "").split("\n")) {
    const bullet = line.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.type === "list") last.items.push(bullet[1]);
      else blocks.push({ type: "list", items: [bullet[1]] });
    } else if (line.trim()) {
      blocks.push({ type: "p", text: line });
    }
  }
  return (
    <View style={styles.rich}>
      {blocks.map((block, index) => (block.type === "list" ? (
        <View key={index} style={styles.list}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.listItem}>
              <AppText style={[styles.body, { color }]}>•</AppText>
              <AppText style={[styles.body, styles.flex, { color }]}>{inline(item, color)}</AppText>
            </View>
          ))}
        </View>
      ) : (
        <AppText key={index} style={[styles.body, { color }]}>{inline(block.text, color)}</AppText>
      )))}
    </View>
  );
};

// Reveals a new answer a few words at a time, like a chat app typing (skipped in tests and for reduced motion).
const useTypewriter = (text, enabled) => {
  const reducedMotion = useReducedMotion();
  const skip = !enabled || reducedMotion || process.env.NODE_ENV === "test";
  const [shown, setShown] = useState(skip ? text.length : 0);
  useEffect(() => {
    if (skip) return undefined;
    const timer = setInterval(() => {
      setShown((count) => {
        const next = text.indexOf(" ", count + 4);
        if (next === -1) {
          clearInterval(timer);
          return text.length;
        }
        return next;
      });
    }, 30);
    return () => clearInterval(timer);
  }, [text, skip]);
  return { text: skip ? text : text.slice(0, shown), done: skip || shown >= text.length };
};

const ActionButton = ({ label, onPress, active, disabled, children }) => (
  <PressableScale haptic="selection" onPress={onPress} disabled={disabled} accessibilityLabel={label} style={[styles.action, active && styles.actionOn, disabled && styles.disabled]}>
    {children}
  </PressableScale>
);

const Actions = ({ message, isLast, onFeedback, onRegenerate, busy }) => {
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState("");
  const vote = message.feedback?.helpful;
  const iconColor = (on) => (on ? palette.slate[900] : palette.slate[400]);

  const sendDown = async () => {
    await onFeedback(message._id, false, comment);
    setAsking(false);
  };

  return (
    <View style={styles.actionsWrap}>
      <View style={styles.actions}>
        <ActionButton label="Share" onPress={() => Share.share({ message: message.text }).catch(() => {})}>
          <Share2 size={16} color={palette.slate[400]} />
        </ActionButton>
        <ActionButton label="Helpful" active={vote === true} onPress={() => onFeedback(message._id, true)}>
          <ThumbsUp size={16} color={iconColor(vote === true)} fill={vote === true ? palette.slate[900] : "none"} />
        </ActionButton>
        <ActionButton label="Not helpful" active={vote === false} onPress={() => setAsking((open) => !open)}>
          <ThumbsDown size={16} color={iconColor(vote === false)} fill={vote === false ? palette.slate[900] : "none"} />
        </ActionButton>
        {isLast && onRegenerate ? (
          <ActionButton label="Regenerate" onPress={onRegenerate} disabled={busy}>
            <RefreshCw size={16} color={palette.slate[400]} />
          </ActionButton>
        ) : null}
        {vote !== undefined && vote !== null ? <AppText variant="caption" color={palette.slate[400]} style={styles.thanks}>Shukriya — AI isse seekhta hai.</AppText> : null}
      </View>
      {asking ? (
        <View style={styles.feedbackRow}>
          <TextInput
            value={comment}
            onChangeText={setComment}
            maxLength={500}
            placeholder="Kya galat tha? (zaroori nahi)"
            placeholderTextColor={palette.slate[400]}
            style={styles.feedbackInput}
            accessibilityLabel="What was wrong"
          />
          <PressableScale onPress={sendDown} style={styles.feedbackSend} accessibilityLabel="Send feedback">
            <AppText style={styles.feedbackSendText}>Bhejein</AppText>
          </PressableScale>
        </View>
      ) : null}
    </View>
  );
};

// Saathi's small avatar beside its answers.
export const BotAvatar = () => (
  <LinearGradient colors={[palette.indigo[500], palette.cyan[500], palette.emerald[500]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
    <Sparkles size={15} color={palette.white} />
  </LinearGradient>
);

const ChatMessage = ({ message, isLast, animate, onFeedback, onRegenerate, onQuickReply, busy }) => {
  const mine = message.role === "user";
  const typed = useTypewriter(message.text ?? "", animate && !mine);
  const assessment = message.assessment;
  // The latest question round can be answered with taps instead of typing.
  const quick = !mine && isLast && onQuickReply && assessment?.stage === "gathering"
    && (assessment.checkSymptoms?.length > 0 || assessment.askDuration);

  if (mine) {
    return (
      <Animated.View entering={FadeInUp.duration(250)} style={styles.mineRow}>
        <LinearGradient colors={[palette.indigo[600], palette.violet[600]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.mine}>
          <AppText style={[styles.body, { color: palette.white }]}>{message.text}</AppText>
        </LinearGradient>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeInUp.duration(250)} style={styles.botRow}>
      <BotAvatar />
      <View style={styles.flex}>
        <View style={styles.bot}>
          <RichText text={typed.text} />
          {typed.done && quick ? (
            <QuickReplies symptoms={assessment.checkSymptoms} askDuration={assessment.askDuration} onSend={onQuickReply} busy={busy} />
          ) : null}
          {/* Tappable symptoms already ask these questions; other questions are listed. */}
          {typed.done ? <AssessmentCard assessment={assessment} showQuestions={!assessment?.checkSymptoms?.length} /> : null}
        </View>
        {typed.done && message._id && onFeedback ? (
          <Actions message={message} isLast={isLast} onFeedback={onFeedback} onRegenerate={onRegenerate} busy={busy} />
        ) : null}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23 },
  bold: { fontFamily: fonts.bold },
  rich: { gap: 6 },
  list: { gap: 4 },
  listItem: { flexDirection: "row", gap: 8 },
  mineRow: { flexDirection: "row", justifyContent: "flex-end" },
  mine: { maxWidth: "85%", paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22, borderBottomRightRadius: 6 },
  botRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  avatar: { width: 30, height: 30, borderRadius: 11, alignItems: "center", justifyContent: "center", marginTop: 2 },
  bot: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 22, borderTopLeftRadius: 6, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.slate[200] },
  actionsWrap: { marginTop: 4 },
  actions: { flexDirection: "row", alignItems: "center", gap: 2 },
  action: { padding: 7, borderRadius: radius.sm },
  actionOn: { backgroundColor: palette.slate[100] },
  disabled: { opacity: 0.4 },
  thanks: { marginLeft: 6, flex: 1 },
  feedbackRow: { flexDirection: "row", gap: 8, marginTop: 6 },
  feedbackInput: { flex: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: palette.slate[300], fontFamily: fonts.regular, fontSize: 14, color: palette.slate[900], backgroundColor: palette.white },
  feedbackSend: { paddingHorizontal: 14, justifyContent: "center", borderRadius: radius.md, backgroundColor: palette.slate[900] },
  feedbackSendText: { fontFamily: fonts.bold, fontSize: 13, color: palette.white },
});

export default ChatMessage;
