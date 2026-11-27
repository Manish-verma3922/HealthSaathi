import { Text } from "react-native";
import { colors, textVariants } from "@/theme";

// All app text goes through here so the font and type scale stay consistent.
const AppText = ({ variant = "body", color = colors.text, align, style, children, ...props }) => (
  <Text
    {...props}
    style={[textVariants[variant], { color }, align && { textAlign: align }, style]}
  >
    {children}
  </Text>
);

export default AppText;
