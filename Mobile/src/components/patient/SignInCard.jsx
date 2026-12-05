import { useRouter } from "expo-router";
import { LogIn, UserPlus } from "lucide-react-native";
import { AppText, Button, Card } from "@/components/ui";
import { palette } from "@/theme";

// Shown to guests on screens that need an account.
const SignInCard = ({ title = "Sign in to continue", message }) => {
  const router = useRouter();
  return (
    <Card>
      <AppText variant="h3">{title}</AppText>
      {message ? <AppText variant="small" color={palette.slate[600]}>{message}</AppText> : null}
      <Button title="Sign in" icon={LogIn} onPress={() => router.push("/login")} />
      <Button title="Create a free account" icon={UserPlus} variant="secondary" onPress={() => router.push("/register")} />
    </Card>
  );
};

export default SignInCard;
