import { ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { ArrowRight, MessageCircle } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import SaathiOrb from "@/components/ai/SaathiOrb";
import { fonts, palette, radius, shadows } from "@/theme";

const PROMPTS = ["Fever & headache", "Pet mein dard", "Normal BP kitna?", "Cough & sore throat"];

// Home's big entry to the assistant: Saathi's face, what it does and tap-to-ask prompts.
const AiAssistantCard = () => {
  const router = useRouter();
  const ask = (q) => router.push(q ? `/patient/ai-assistant?q=${encodeURIComponent(q)}` : "/patient/ai-assistant");
  return (
    <View style={[styles.wrap, shadows.lg]}>
      <LinearGradient colors={[palette.slate[950], "#1e1b4b", "#064e3b"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <PressableScale onPress={() => ask()} style={styles.top} accessibilityLabel="Ask Saathi AI">
        <SaathiOrb size={64} />
        <View style={styles.text}>
          <AppText variant="eyebrow" color={palette.emerald[300]}>Saathi AI · free</AppText>
          <AppText variant="h3" color={palette.white}>Not feeling well? Ask me.</AppText>
          <AppText variant="small" color="rgba(255,255,255,0.72)">Ask in Hindi or English — I&apos;ll guide your next step.</AppText>
        </View>
      </PressableScale>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.prompts}>
        {PROMPTS.map((prompt) => (
          <PressableScale key={prompt} onPress={() => ask(prompt)} style={styles.prompt} accessibilityLabel={`Ask: ${prompt}`}>
            <AppText style={styles.promptText}>{prompt}</AppText>
          </PressableScale>
        ))}
      </ScrollView>
      <PressableScale onPress={() => ask()} style={styles.cta} accessibilityLabel="Start a chat with Saathi AI">
        <MessageCircle size={16} color={palette.slate[900]} />
        <AppText style={styles.ctaText}>Start chat</AppText>
        <ArrowRight size={16} color={palette.slate[900]} />
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 16, borderRadius: radius.xl, overflow: "hidden", padding: 16 },
  top: { flexDirection: "row", alignItems: "center", gap: 14 },
  text: { flex: 1, gap: 2 },
  prompts: { gap: 8, paddingTop: 14 },
  prompt: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  promptText: { color: palette.white, fontFamily: fonts.semibold, fontSize: 12 },
  cta: { marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 11, borderRadius: radius.full, backgroundColor: palette.white },
  ctaText: { fontFamily: fonts.bold, fontSize: 14, color: palette.slate[900] },
});

export default AiAssistantCard;
