import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";
import { notifications } from "./fixtures";
import { serviceGroups } from "@/data/homeContent";

const APP_DIR = "./src/app";

beforeEach(async () => {
  SecureStore.__store.clear();
  await AsyncStorage.clear();
  SecureStore.__store.set("healthSaathi.token", "test-token");
  SecureStore.__store.set("healthSaathi.user", JSON.stringify(makeUser("patient")));
});

const base = {
  "GET /auth/me": { user: makeUser("patient") },
  "GET /notifications": notifications,
  "GET /family": { count: 0, max: 10, members: [] },
  "GET /ai-assistant/sessions": { sessions: [] },
};

describe("Saathi AI", () => {
  it("floats on home and opens the assistant", async () => {
    mockApi(base);
    const app = await renderRouter(APP_DIR, { initialUrl: "/patient" });
    const orb = await screen.findByLabelText("Open Saathi AI assistant");
    await fireEvent(orb, "accessibilityTap");
    await waitFor(() => expect(app.getPathname()).toBe("/patient/ai-assistant"));
    expect(await screen.findByText("Aaj aapko kya takleef hai?")).toBeTruthy();
    expect(screen.queryByLabelText("Open Saathi AI assistant")).toBeNull();
  });

  it("is also on the home screen as a card", async () => {
    mockApi(base);
    await renderRouter(APP_DIR, { initialUrl: "/patient" });
    expect(await screen.findByText("Not feeling well? Ask me.")).toBeTruthy();
  });

  it("sends a question tapped on the home card", async () => {
    const calls = mockApi({
      ...base,
      "POST /ai-assistant/sessions": { session: { _id: "s1", messages: [] } },
      "POST /ai-assistant/sessions/s1/messages": {
        userMessage: { _id: "u1", role: "user", text: "Fever & headache" },
        assistantMessage: { _id: "b1", role: "assistant", text: "Drink fluids and rest." },
        lastTriage: "self_care",
      },
    });
    await renderRouter(APP_DIR, { initialUrl: "/patient/ai-assistant?q=Fever%20%26%20headache" });
    expect(await screen.findByText("Drink fluids and rest.")).toBeTruthy();
    expect(calls.find((call) => call.path === "/ai-assistant/sessions/s1/messages").body.text).toBe("Fever & headache");
  });
});

describe("All services", () => {
  it("lists every feature and filters by search", async () => {
    mockApi(base);
    await renderRouter(APP_DIR, { initialUrl: "/patient/services" });
    for (const item of serviceGroups.flatMap((group) => group.items)) {
      expect(await screen.findByLabelText(item.title)).toBeTruthy();
    }
    await fireEvent.changeText(screen.getByLabelText("Search services, e.g. reports"), "blood");
    await waitFor(() => expect(screen.queryByLabelText("Order medicines")).toBeNull());
    expect(screen.getByLabelText("Blood donors")).toBeTruthy();
  });

  it("opens from the home shortcuts", async () => {
    mockApi(base);
    const app = await renderRouter(APP_DIR, { initialUrl: "/patient" });
    await fireEvent.press((await screen.findAllByLabelText("All services"))[0]);
    await waitFor(() => expect(app.getPathname()).toBe("/patient/services"));
  });

  it("puts the website's help and policy pages in the account", async () => {
    mockApi(base);
    await renderRouter(APP_DIR, { initialUrl: "/patient/account" });
    for (const label of ["Contact us", "About Health Saathi", "Partner with us", "Privacy policy", "Refund policy", "Shipping policy"]) {
      expect(await screen.findByText(label)).toBeTruthy();
    }
  });
});
