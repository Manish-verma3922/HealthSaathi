// Per-weight imports, so only these five files are bundled (not all 15 styles).
import { PlusJakartaSans_400Regular } from "@expo-google-fonts/plus-jakarta-sans/400Regular";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";

// The website's font (Plus Jakarta Sans 400–800), loaded once in the root layout.
export const fontAssets = {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
};

export const fonts = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extrabold: "PlusJakartaSans_800ExtraBold",
};

// Sizes follow Tailwind's scale (text-xs … text-4xl) with matching line heights.
export const textVariants = {
  display: { fontSize: 32, lineHeight: 38, fontFamily: fonts.extrabold, letterSpacing: -0.6 },
  h1: { fontSize: 26, lineHeight: 32, fontFamily: fonts.extrabold, letterSpacing: -0.4 },
  h2: { fontSize: 21, lineHeight: 28, fontFamily: fonts.bold, letterSpacing: -0.2 },
  h3: { fontSize: 17, lineHeight: 24, fontFamily: fonts.bold },
  body: { fontSize: 15, lineHeight: 22, fontFamily: fonts.regular },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontFamily: fonts.semibold },
  small: { fontSize: 13, lineHeight: 19, fontFamily: fonts.regular },
  label: { fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: fonts.medium },
  eyebrow: { fontSize: 11, lineHeight: 14, fontFamily: fonts.bold, letterSpacing: 1.2, textTransform: "uppercase" },
};
