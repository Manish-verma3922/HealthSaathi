import { LinearGradient } from "expo-linear-gradient";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { colors, fonts, gradients, palette, radius, shadows } from "@/theme";
import AppText from "./AppText";
import PressableScale from "./PressableScale";

const sizes = {
  md: { height: 52, paddingHorizontal: 20, fontSize: 15, icon: 18 },
  sm: { height: 40, paddingHorizontal: 14, fontSize: 13, icon: 16 },
};

// variant: primary (brand gradient) | secondary (white, bordered) | ghost | light (white on dark headers)
const Button = ({
  title,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon: Icon,
  iconRight: IconRight,
  gradient = gradients.brand,
  fullWidth = true,
  style,
  accessibilityLabel,
}) => {
  const s = sizes[size];
  const isDisabled = disabled || loading;
  const textColor = {
    primary: palette.white,
    secondary: colors.text,
    ghost: colors.primary,
    light: palette.indigo[700],
  }[variant];

  const content = (
    <View style={[styles.row, { height: s.height, paddingHorizontal: s.paddingHorizontal }]}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {Icon && <Icon size={s.icon} color={textColor} strokeWidth={2.4} />}
          <AppText style={{ fontFamily: fonts.bold, fontSize: s.fontSize, color: textColor }}>{title}</AppText>
          {IconRight && <IconRight size={s.icon} color={textColor} strokeWidth={2.4} />}
        </>
      )}
    </View>
  );

  return (
    <PressableScale
      onPress={onPress}
      disabled={isDisabled}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.base,
        fullWidth && styles.fullWidth,
        variant === "primary" && !isDisabled && shadows.md,
        variant === "secondary" && styles.secondary,
        variant === "light" && styles.light,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {variant === "primary" ? (
        <LinearGradient
          colors={isDisabled ? [palette.slate[400], palette.slate[400]] : gradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradient}
        >
          {content}
        </LinearGradient>
      ) : (
        content
      )}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, alignSelf: "flex-start" },
  fullWidth: { alignSelf: "stretch" },
  gradient: { borderRadius: radius.md },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  secondary: { backgroundColor: palette.white, borderWidth: 1, borderColor: colors.border },
  light: { backgroundColor: palette.white },
  disabled: { opacity: 0.7 },
});

export default Button;
