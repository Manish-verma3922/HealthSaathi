import { Text } from "react-native";
import { colors, textVariants } from "@/theme";
import { translateChildren, useLanguageVersion } from "@/i18n/translate";

// All app text goes through here so the font, type scale and language (Account → Language) stay consistent.
const AppText = ({ variant = "body", color = colors.text, align, style, children, ...props }) => {
  useLanguageVersion();
  return (
    <Text
      {...props}
      style={[textVariants[variant], { color }, align && { textAlign: align }, style]}
    >
      {translateChildren(children)}
    </Text>
  );
};

export default AppText;
