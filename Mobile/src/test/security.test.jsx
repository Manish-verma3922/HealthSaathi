// Sessions that renew themselves, the admin email code, account tools, order complaints and translation.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Text } from "react-native";
import { act, fireEvent, render, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";
import { order, tracking } from "./fixtures";
import AppText from "@/components/ui/AppText";
import { setLanguage } from "@/i18n/translate";

const APP_DIR = "./src/app";

const signInAs = (user, { token = "test-token", refreshToken = "refresh-1" } = {}) => {
  SecureStore.__store.set("healthSaathi.token", token);
  SecureStore.__store.set("healthSaathi.refreshToken", refreshToken);
  SecureStore.__store.set("healthSaathi.user", JSON.stringify(user));
};

const notifications = { notifications: [], unreadCount: 0 };

beforeEach(async () => {
  SecureStore.__store.clear();
  await AsyncStorage.clear();
});

afterEach(async () => {
  await act(() => setLanguage("en"));
});

describe("sessions", () => {
  it("renews an expired access token with the refresh token", async () => {
    const patient = makeUser("patient");
    signInAs(patient, { token: "old-token" });
    const calls = mockApi({
      "GET /auth/me": ({ headers }) => (headers.Authorization === "Bearer new-token"
        ? { user: patient }
        : { status: 401, json: { message: "The access token is invalid or expired." } }),
      "POST /auth/refresh": { token: "new-token", refreshToken: "refresh-2", user: patient },
      "GET /notifications": notifications,
    });
    const app = await renderRouter(APP_DIR, { initialUrl: "/" });
    await waitFor(() => expect(app.getPathname()).toBe("/patient"));
    await waitFor(() => expect(SecureStore.__store.get("healthSaathi.token")).toBe("new-token"));
    expect(SecureStore.__store.get("healthSaathi.refreshToken")).toBe("refresh-2");
    expect(calls.find((call) => call.path === "/auth/refresh").body).toEqual({ refreshToken: "refresh-1" });
  });

  it("signs out when the refresh token is no longer valid", async () => {
    signInAs(makeUser("doctor"));
    mockApi({
      "GET /auth/me": { status: 401, json: { message: "expired" } },
      "POST /auth/refresh": { status: 401, json: { message: "Your session has ended. Please sign in again." } },
    });
    await renderRouter(APP_DIR, { initialUrl: "/" });
    await waitFor(() => expect(SecureStore.__store.has("healthSaathi.token")).toBe(false));
    expect(SecureStore.__store.has("healthSaathi.refreshToken")).toBe(false);
  });
});

describe("admin sign-in", () => {
  it("asks for the code emailed to the admin", async () => {
    const admin = makeUser("admin");
    mockApi({
      "POST /auth/admin/login": { otpRequired: true, challenge: "challenge-1", message: "We emailed a 6-digit code to ad***@example.com." },
      "POST /auth/admin/login/verify": ({ body }) => (body.code === "123456"
        ? { token: "admin-token", refreshToken: "r", user: admin }
        : { status: 401, json: { message: "The code is not correct." } }),
      "GET /auth/me": { user: admin },
      "GET /notifications": notifications,
      "GET /admin/overview": { pending: {}, counts: {} },
    });
    const app = await renderRouter(APP_DIR, { initialUrl: "/admin-login" });
    await fireEvent.changeText(await screen.findByLabelText("Admin email"), "admin@example.com");
    await fireEvent.changeText(screen.getByLabelText("Password"), "admin-password");
    await fireEvent.changeText(screen.getByLabelText("Access code"), "HSA-AAAA-BBBB-CCCC");
    await fireEvent.press(screen.getByLabelText("Sign in as admin"));

    await fireEvent.changeText(await screen.findByLabelText("Sign-in code"), "000000");
    await fireEvent.press(screen.getByLabelText("Verify and sign in"));
    expect(await screen.findByText("The code is not correct.")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Sign-in code"), "123456");
    await fireEvent.press(screen.getByLabelText("Verify and sign in"));
    await waitFor(() => expect(app.getPathname()).toBe("/admin"));
  });
});

describe("account tools", () => {
  it("partners see their licence status and everyone can delete their account", async () => {
    const doctor = makeUser("doctor");
    signInAs(doctor);
    const calls = mockApi({
      "GET /auth/me": { user: doctor },
      "GET /notifications": notifications,
      "GET /auth/me/license": { license: null, label: "Medical council registration certificate", required: true },
      "GET /auth/me/deletion-check": { canDelete: true, blockers: [] },
      "DELETE /auth/me": { message: "Your account has been deleted." },
    });
    await renderRouter(APP_DIR, { initialUrl: "/doctor/account" });
    expect(await screen.findByText(/Medical council registration certificate to get approved/)).toBeTruthy();

    await fireEvent.press(await screen.findByLabelText("Delete my account"));
    await fireEvent.changeText(await screen.findByLabelText("Your password"), "secret-pass");
    await fireEvent.changeText(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await fireEvent.press(screen.getByLabelText("Permanently delete"));
    await waitFor(() => expect(SecureStore.__store.has("healthSaathi.token")).toBe(false));
    expect(calls.find((call) => call.method === "DELETE").body).toEqual({ password: "secret-pass", confirm: "DELETE" });
  });

  it("shows what blocks deleting the account", async () => {
    const patient = makeUser("patient");
    signInAs(patient);
    mockApi({
      "GET /auth/me": { user: patient },
      "GET /notifications": notifications,
      "GET /family": { count: 0, max: 10, members: [] },
      "GET /auth/me/deletion-check": { canDelete: false, blockers: ["You have a medicine order in progress."] },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/account" });
    await fireEvent.press(await screen.findByLabelText("Delete my account"));
    expect(await screen.findByText(/You have a medicine order in progress./)).toBeTruthy();
    expect(screen.queryByLabelText("Permanently delete")).toBeNull();
  });
});

describe("order complaints", () => {
  it("patients report a problem with a delivered order", async () => {
    const patient = makeUser("patient");
    signInAs(patient);
    const delivered = { ...order, status: "delivered", deliveredAt: new Date().toISOString() };
    const calls = mockApi({
      "GET /auth/me": { user: patient },
      "GET /notifications": notifications,
      "GET /orders/o1/tracking": { order: delivered, tracking },
      [`POST /orders/${order._id}/issue`]: { issue: { type: "damaged", status: "open" } },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/orders/o1" });
    await fireEvent.press(await screen.findByLabelText("Report a problem"));
    await fireEvent.press(await screen.findByText("Damaged pack"));
    await fireEvent.changeText(screen.getByLabelText("Details"), "The strip was crushed and wet.");
    await fireEvent.press(screen.getByLabelText("Send to support"));
    await waitFor(() => expect(calls.some((call) => call.method === "POST" && call.path.endsWith("/issue"))).toBe(true));
    expect(calls.find((call) => call.path.endsWith("/issue")).body).toEqual({ type: "damaged", details: "The strip was crushed and wet." });
  });
});

describe("translation", () => {
  it("shows app text in the chosen language and caches it", async () => {
    global.fetch = jest.fn(async (url) => {
      const text = decodeURIComponent(String(url).match(/[?&]q=([^&]+)/)[1]);
      const hindi = { "My orders": "मेरे ऑर्डर", "Total ₹90": "कुल ₹90" }[text] ?? text;
      return { ok: true, status: 200, json: async () => [[[hindi, text]]] };
    });
    await render(<><AppText>My orders</AppText><AppText>Total ₹{90}</AppText><Text>₹90</Text></>);
    expect(screen.getByText("My orders")).toBeTruthy();

    await act(() => setLanguage("hi"));
    expect(await screen.findByText("मेरे ऑर्डर")).toBeTruthy();
    expect(await screen.findByText("कुल ₹90")).toBeTruthy();
    expect(String(global.fetch.mock.calls[0][0])).toContain("tl=hi");

    // Back to English instantly, and Hindi again without asking Google a second time.
    await act(() => setLanguage("en"));
    expect(await screen.findByText("My orders")).toBeTruthy();
    const fetched = global.fetch.mock.calls.length;
    await act(() => setLanguage("hi"));
    expect(await screen.findByText("मेरे ऑर्डर")).toBeTruthy();
    expect(global.fetch.mock.calls.length).toBe(fetched);
  });
});
