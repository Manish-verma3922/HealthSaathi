import { useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";
import { fonts, palette, radius } from "@/theme";

const DEFAULT_LENGTH = 6;

// Six boxes over one hidden input, so paste and SMS/email autofill still work.
const OtpInput = ({ value, onChange, autoFocus = true, disabled = false, length = DEFAULT_LENGTH }) => {
  const inputRef = useRef(null);
  const [focused, setFocused] = useState(false);

  return (
    <Pressable onPress={() => inputRef.current?.focus()} accessibilityLabel="Verification code" style={styles.row}>
      {Array.from({ length }, (_, index) => (
        <Box
          key={index}
          char={value[index] ?? ""}
          active={focused && index === Math.min(value.length, length - 1)}
        />
      ))}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus={autoFocus}
        editable={!disabled}
        caretHidden
        style={styles.hidden}
      />
    </Pressable>
  );
};

const Box = ({ char, active }) => {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(active ? 1.06 : 1, { damping: 14 }) }],
    borderColor: active ? palette.indigo[500] : char ? palette.indigo[300] : palette.slate[300],
  }));
  return (
    <Animated.View style={[styles.box, style]}>
      <Animated.Text style={styles.char}>{char}</Animated.Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  box: {
    flex: 1,
    aspectRatio: 0.85,
    maxWidth: 52,
    borderWidth: 1.5,
    borderRadius: radius.md,
    backgroundColor: palette.white,
    alignItems: "center",
    justifyContent: "center",
  },
  char: { fontFamily: fonts.bold, fontSize: 22, color: palette.slate[900] },
  hidden: { position: "absolute", width: 1, height: 1, opacity: 0 },
});

export default OtpInput;
