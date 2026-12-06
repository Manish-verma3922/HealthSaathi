import { useState } from "react";
import { Alert, StyleSheet } from "react-native";
import { Mic, MicOff } from "lucide-react-native";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { PressableScale } from "@/components/ui";
import { palette, radius } from "@/theme";

// Speak to search ("बुखार की दवा", "Dolo 650") or to ask the assistant. Hindi recognition also understands English words.
const VoiceSearchButton = ({ onResult, onStart, lang = "hi-IN", title = "Voice search", label = "Search by voice" }) => {
  const [listening, setListening] = useState(false);

  useSpeechRecognitionEvent("result", (event) => {
    const text = event.results?.[0]?.transcript?.trim();
    if (event.isFinal && text) onResult(text);
  });
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("error", (event) => {
    setListening(false);
    if (event.error !== "no-speech" && event.error !== "aborted") Alert.alert(title, "Didn't catch that. Please try again.");
  });

  const toggle = async () => {
    if (listening) {
      ExpoSpeechRecognitionModule.stop();
      return;
    }
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        Alert.alert(title, "Speech recognition is not available on this phone. Use the mic on your keyboard instead.");
        return;
      }
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Microphone needed", "Allow the microphone to use your voice.");
        return;
      }
      onStart?.();
      setListening(true);
      ExpoSpeechRecognitionModule.start({ lang, interimResults: false, maxAlternatives: 1, continuous: false });
    } catch {
      setListening(false);
      Alert.alert(title, "Voice needs the latest app version.");
    }
  };

  return (
    <PressableScale onPress={toggle} accessibilityLabel={listening ? "Stop listening" : label} style={[styles.button, listening && styles.listening]}>
      {listening ? <MicOff size={18} color={palette.white} /> : <Mic size={18} color={palette.indigo[600]} />}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: palette.indigo[50] },
  listening: { backgroundColor: palette.red[500] },
});

export default VoiceSearchButton;
