import MaskedView from "@react-native-masked-view/masked-view";
import { LinearGradient } from "expo-linear-gradient";
import { Text } from "react-native";
import { gradients, textVariants } from "@/theme";

// The site's `.text-gradient`: heading words filled with the brand gradient.
const GradientText = ({ children, variant = "h1", colors = gradients.text, style }) => {
  const textStyle = [textVariants[variant], style];
  return (
    <MaskedView maskElement={<Text style={textStyle}>{children}</Text>}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}>
        {/* Invisible copy gives the gradient the exact size of the text. */}
        <Text style={[textStyle, { opacity: 0 }]}>{children}</Text>
      </LinearGradient>
    </MaskedView>
  );
};

export default GradientText;
