import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "react-native";
import { gradients, textVariants } from "@/theme";
import { translateChildren, useLanguageVersion } from "@/i18n/translate";

// The site's `.text-gradient`: heading words filled with the brand gradient.
const GradientText = ({ children, variant = "h1", colors = gradients.text, style }) => {
  useLanguageVersion();
  const textStyle = [textVariants[variant], style];
  const content = translateChildren(children);
  return (
    <MaskedView maskElement={<Text style={textStyle}>{content}</Text>}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}>
        {/* Invisible copy gives the gradient the exact size of the text. */}
        <Text style={[textStyle, { opacity: 0 }]}>{content}</Text>
      </LinearGradient>
    </MaskedView>
  );
};

export default GradientText;
