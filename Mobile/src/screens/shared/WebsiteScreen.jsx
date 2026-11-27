import { useMemo, useState } from "react";
import { ActivityIndicator, Linking, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { useLocalSearchParams } from "expo-router";
import { Globe } from "lucide-react-native";
import { EmptyState, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/context/useAuth";
import { palette } from "@/theme";
import { WEBSITE_URL } from "@/config";


// Opens a website page inside the app, already signed in with the app's session.
// Used for video calls (WebRTC needs a browser engine) and rarely used settings pages.
const WebsiteScreen = () => {
  const { path = "/", title = "Health Saathi" } = useLocalSearchParams();
  const { token, user } = useAuth();
  const [loading, setLoading] = useState(true);

  // The website keeps its session in localStorage under "healthSaathiAuth" (see Frontend AuthContext).
  const injected = useMemo(() => {
    const session = JSON.stringify(JSON.stringify(token && user ? { token, user } : null));
    return `try { if (${session} !== "null") localStorage.setItem("healthSaathiAuth", ${session}); } catch (e) {} true;`;
  }, [token, user]);

  if (!WEBSITE_URL) {
    return (
      <View style={styles.flex}>
        <ScreenHeader title={String(title)} />
        <EmptyState icon={Globe} title="Website address not set" message="Start the website (npm run dev in Frontend) or set EXPO_PUBLIC_WEBSITE_URL in Mobile/.env." />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <ScreenHeader title={String(title)} />
      <WebView
        source={{ uri: `${WEBSITE_URL}${String(path).startsWith("/") ? path : `/${path}`}` }}
        injectedJavaScriptBeforeContentLoaded={injected}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        onLoadEnd={() => setLoading(false)}
        onShouldStartLoadWithRequest={(request) => {
          if (/^(https?|about|data|blob):/i.test(request.url)) return true;
          Linking.openURL(request.url).catch(() => {});
          return false;
        }}
        style={styles.flex}
      />
      {loading ? <ActivityIndicator style={styles.loading} color={palette.indigo[600]} size="large" /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { position: "absolute", top: "50%", alignSelf: "center" },
});

export default WebsiteScreen;
