import { forwardRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Eye, EyeOff } from "lucide-react-native";
import { colors, fonts, palette, radius } from "@/theme";
import AppText from "./AppText";
import { translate, useLanguageVersion } from "@/i18n/translate";

// A labelled input with the site's indigo focus ring, animated in.
const TextField = forwardRef(({
  label,
  icon: Icon,
  error,
  hint,
  secure = false,
  multiline = false,
  right,
  style,
  onFocus,
  onBlur,
  ...props
}, ref) => {
  useLanguageVersion();
  const [hidden, setHidden] = useState(secure);
  const focus = useSharedValue(0);

  const ringStyle = useAnimatedStyle(() => ({
    borderColor: error
      ? palette.red[500]
      : interpolateColor(focus.value, [0, 1], [colors.borderStrong, palette.indigo[500]]),
    shadowOpacity: focus.value * 0.18,
  }));

  return (
    <View style={style}>
      {label ? <AppText variant="label" color={palette.slate[700]} style={styles.label}>{label}</AppText> : null}
      <Animated.View style={[styles.box, multiline && styles.boxMultiline, ringStyle]}>
        {Icon ? <Icon size={18} color={palette.slate[400]} style={styles.icon} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={palette.slate[400]}
          {...props}
          placeholder={typeof props.placeholder === "string" ? translate(props.placeholder) : props.placeholder}
          multiline={multiline}
          secureTextEntry={secure && hidden}
          onFocus={(event) => {
            focus.set(withTiming(1, { duration: 180 }));
            onFocus?.(event);
          }}
          onBlur={(event) => {
            focus.set(withTiming(0, { duration: 180 }));
            onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.inputMultiline]}
          accessibilityLabel={props.accessibilityLabel ?? label}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((value) => !value)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
          >
            {hidden ? <Eye size={19} color={palette.slate[500]} /> : <EyeOff size={19} color={palette.slate[500]} />}
          </Pressable>
        ) : right}
      </Animated.View>
      {error ? (
        <AppText variant="caption" color={palette.red[600]} style={styles.helper}>{error}</AppText>
      ) : hint ? (
        <AppText variant="caption" color={colors.textSubtle} style={styles.helper}>{hint}</AppText>
      ) : null}
    </View>
  );
});

TextField.displayName = "TextField";

const styles = StyleSheet.create({
  label: { marginBottom: 7 },
  box: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderRadius: radius.md,
    backgroundColor: palette.white,
    shadowColor: palette.indigo[500],
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  boxMultiline: { alignItems: "flex-start", paddingVertical: 12 },
  icon: { marginRight: 10 },
  input: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
    paddingVertical: 12,
  },
  inputMultiline: { minHeight: 76, textAlignVertical: "top", paddingVertical: 0 },
  helper: { marginTop: 6 },
});

export default TextField;
