import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Modal, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { api } from "@/api/client";
import { palette, radius } from "@/theme";

// Razorpay Checkout inside a WebView: the same checkout.js the website loads, so it works in
// Expo Go without a native SDK. The page posts Razorpay's result back to the app, which then
// confirms it with the same /payment/verify endpoints the website uses.
const PaymentContext = createContext(null);

const checkoutPage = (checkout, description) => {
  const options = {
    key: checkout.keyId,
    order_id: checkout.razorpayOrderId,
    amount: checkout.amount,
    currency: checkout.currency || "INR",
    name: "Health Saathi",
    description,
    prefill: checkout.prefill || {},
    theme: { color: "#4f46e5" },
  };
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font-family:sans-serif;background:#f8fafc;display:flex;align-items:center;justify-content:center;height:100vh;color:#475569}</style>
</head><body><p id="s">Opening secure payment…</p>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<script>
  function send(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  try {
    var options = ${JSON.stringify(options)};
    options.handler = function (r) { send({ type: "success", response: r }); };
    options.modal = { ondismiss: function () { send({ type: "dismiss" }); }, confirm_close: true };
    var rzp = new Razorpay(options);
    rzp.on("payment.failed", function (e) { send({ type: "failed", message: (e.error && e.error.description) || "Payment failed." }); });
    rzp.open();
  } catch (e) { send({ type: "failed", message: "The payment window could not be opened." }); }
</script></body></html>`;
};

// Body the backend's verify endpoints expect.
const verificationBody = (response) => ({
  razorpayOrderId: response.razorpay_order_id,
  razorpayPaymentId: response.razorpay_payment_id,
  signature: response.razorpay_signature,
});

// Paths for each kind of payable thing: [start/resume path, verify path].
const PAYABLE = {
  order: (id) => [`/orders/${id}/payment`, `/orders/${id}/payment/verify`],
  appointment: (id) => [`/appointments/${id}/payment`, `/appointments/${id}/payment/verify`],
  lab: (id) => [`/lab-bookings/${id}/payment`, `/lab-bookings/${id}/payment/verify`],
  ambulance: (id) => [`/ambulance/bookings/${id}/payment`, `/ambulance/bookings/${id}/payment/verify`],
};

export const PaymentProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const settle = useRef(null);

  // Opens Razorpay for `checkout`; resolves with Razorpay's response or rejects with a message.
  const openCheckout = useCallback((checkout, description, dismissMessage) =>
    new Promise((resolve, reject) => {
      settle.current = { resolve, reject, dismissMessage };
      setSession({ html: checkoutPage(checkout, description) });
    }), []);

  const finish = (outcome) => {
    const pending = settle.current;
    settle.current = null;
    setSession(null);
    if (!pending) return;
    if (outcome.type === "success") pending.resolve(outcome.response);
    else pending.reject(new Error(outcome.type === "dismiss" ? pending.dismissMessage : outcome.message));
  };

  // Full flow: (optionally fetch a fresh checkout,) pay, then verify with the backend.
  const pay = useCallback(async ({ kind, id, checkout, token, description = "Health Saathi payment", dismissMessage = "Payment was not completed. You can pay later from your bookings." }) => {
    const [startPath, verifyPath] = PAYABLE[kind](id);
    const details = checkout ?? (await api.post(startPath, undefined, { token })).checkout;
    const response = await openCheckout(details, description, dismissMessage);
    return api.post(verifyPath, verificationBody(response), { token });
  }, [openCheckout]);

  const value = useMemo(() => ({ pay }), [pay]);

  return (
    <PaymentContext.Provider value={value}>
      {children}
      <Modal visible={Boolean(session)} animationType="slide" onRequestClose={() => finish({ type: "dismiss" })}>
        <SafeAreaView style={styles.flex}>
          <View style={styles.header}>
            <AppText variant="h3">Secure payment</AppText>
            <PressableScale onPress={() => finish({ type: "dismiss" })} accessibilityLabel="Close payment" style={styles.close}>
              <X size={20} color={palette.slate[700]} />
            </PressableScale>
          </View>
          {session ? (
            <WebView
              source={{ html: session.html, baseUrl: "https://checkout.razorpay.com" }}
              originWhitelist={["*"]}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              renderLoading={() => <ActivityIndicator style={styles.loading} color={palette.indigo[600]} />}
              onMessage={(event) => {
                try {
                  finish(JSON.parse(event.nativeEvent.data));
                } catch {
                  // Ignore messages that are not ours.
                }
              }}
              // UPI apps and bank pages that leave the web: hand them to the phone.
              onShouldStartLoadWithRequest={(request) => {
                if (/^(https?|about|data|blob):/i.test(request.url)) return true;
                Linking.openURL(request.url).catch(() => {});
                return false;
              }}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </PaymentContext.Provider>
  );
};

export const usePayments = () => {
  const value = useContext(PaymentContext);
  if (!value) throw new Error("usePayments must be used within PaymentProvider.");
  return value;
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: palette.white },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: palette.slate[100] },
  close: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: palette.slate[100], alignItems: "center", justifyContent: "center" },
  loading: { position: "absolute", top: "45%", alignSelf: "center" },
});
