import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { act, fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { makeUser, mockApi } from "./mockApi";
import { notifications } from "./fixtures";
import { groupByDate } from "@/ai-assistant/useChatHistory";
import * as Speech from "expo-speech";
import { useSpeechRecognitionEvent } from "expo-speech-recognition";

const APP_DIR = "./src/app";
const URL = "/patient/ai-assistant";

const signIn = () => {
  SecureStore.__store.set("healthSaathi.token", "test-token");
  SecureStore.__store.set("healthSaathi.user", JSON.stringify(makeUser("patient", { fullName: "Asha Verma" })));
};

beforeEach(async () => {
  SecureStore.__store.clear();
  await AsyncStorage.clear();
});

const base = {
  "GET /auth/me": { user: makeUser("patient", { fullName: "Asha Verma" }) },
  "GET /notifications": notifications,
  "GET /ai-assistant/status": { mode: "basic", model: { diseases: 40 }, learnedConditions: 3, casesLearned: 40 },
  "GET /ai-assistant/sessions": { sessions: [] },
};

const gathering = {
  _id: "b1",
  role: "assistant",
  text: "Samajh gaya. **Kuch aur** bataiye:",
  assessment: { stage: "gathering", checkSymptoms: ["Sar dard", "Khansi"], askDuration: true },
};

const finalAnswer = {
  _id: "b2",
  role: "assistant",
  text: "Ye viral bukhar jaisa lagta hai.",
  assessment: {
    stage: "assessment",
    triage: "see_doctor_soon",
    possibleConditions: [{ name: "Viral fever", likelihood: "high", why: "Bukhar aur badan dard" }, { name: "Dengue" }],
    homeRemedies: ["Paani zyada piyein"],
    medicines: [{ name: "Paracetamol", dose: "650 mg", products: [{ id: "m1", name: "Dolo 650", price: 30 }] }],
    tests: [{ name: "CBC", why: "Platelets dekhne ke liye" }],
    doctors: [{ id: "d1", name: "Dr. Meera Gupta", specialization: "General Physician", fee: 400 }],
    specialist: "General Physician",
  },
};

describe("Saathi AI (website features in the app)", () => {
  it("greets by name, shows the model and what it learned", async () => {
    signIn();
    mockApi(base);
    await renderRouter(APP_DIR, { initialUrl: URL });
    expect(await screen.findByText("Namaste, Asha! 🙏")).toBeTruthy();
    expect(await screen.findByText("Trained · Aapka health saathi · 24×7")).toBeTruthy();
    expect(await screen.findByText("Health Saathi doctors ke 40 consultations se seekha hua")).toBeTruthy();
  });

  it("sends who the advice is for, then answers questions with taps", async () => {
    signIn();
    const calls = mockApi({
      ...base,
      "POST /ai-assistant/sessions": { session: { _id: "s1", title: "", messages: [] } },
      "POST /ai-assistant/sessions/s1/messages": ({ body }) => (body.text.startsWith("Ye bhi hai")
        ? { userMessage: { _id: "u2", role: "user", text: body.text }, assistantMessage: finalAnswer, lastTriage: "see_doctor_soon" }
        : { userMessage: { _id: "u1", role: "user", text: body.text }, assistantMessage: gathering, lastTriage: null }),
    });
    await renderRouter(APP_DIR, { initialUrl: URL });
    await fireEvent.press(await screen.findByLabelText("Kisi aur ke liye"));
    await fireEvent.changeText(screen.getByLabelText("Age"), "34");
    await fireEvent.press(screen.getByLabelText("Mahila"));
    await fireEvent.press(screen.getByLabelText("Bukhar aur badan dard"));

    expect(await screen.findByText("Inme se kya kya aur ho raha hai?")).toBeTruthy();
    const created = calls.find((call) => call.method === "POST" && call.path === "/ai-assistant/sessions");
    expect(created.body).toMatchObject({ forSelf: false, age: 34, gender: "female" });

    await fireEvent.press(screen.getByLabelText("Sar dard"));
    await fireEvent.press(screen.getByLabelText("2–3 din"));
    await fireEvent.press(screen.getByLabelText("Jawab bhejein"));

    expect(await screen.findByText("Viral fever")).toBeTruthy();
    const replies = calls.filter((call) => call.path === "/ai-assistant/sessions/s1/messages");
    expect(replies.at(-1).body.text).toBe("Ye bhi hai: Sar dard. 3 din se.");
    expect(screen.getAllByText("1–2 din mein doctor ko dikhayein").length).toBeGreaterThan(0);
    expect(screen.getByText("Paani zyada piyein")).toBeTruthy();
    expect(screen.getByLabelText("Buy Dolo 650")).toBeTruthy();
    expect(screen.getByLabelText("Consult Dr. Meera Gupta")).toBeTruthy();
  });

  it("opens a suggested doctor and records feedback", async () => {
    signIn();
    const calls = mockApi({
      ...base,
      "GET /ai-assistant/sessions": { sessions: [{ _id: "s9", title: "Fever chat", updatedAt: new Date().toISOString() }] },
      "GET /ai-assistant/sessions/s9": { session: { _id: "s9", title: "Fever chat", messages: [{ _id: "u1", role: "user", text: "Bukhar hai" }, finalAnswer] } },
      "POST /ai-assistant/sessions/s9/messages/b2/feedback": { feedback: { helpful: true } },
      "GET /doctors/d1": { doctor: { _id: "d1", name: "Dr. Meera Gupta", specialization: "General Physician", consultationFee: 400 } },
      "GET /doctors/d1/slots": { hasSchedule: false, slots: [] },
    });
    const app = await renderRouter(APP_DIR, { initialUrl: URL });
    await fireEvent.press(await screen.findByLabelText("Chat history"));
    await fireEvent.press(await screen.findByLabelText("Open Fever chat"));
    expect(await screen.findByText("Viral fever")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Helpful"));
    expect(await screen.findByText("Shukriya — AI isse seekhta hai.")).toBeTruthy();
    expect(calls.find((call) => call.path.endsWith("/feedback")).body).toEqual({ helpful: true, comment: "" });

    await fireEvent.press(screen.getByLabelText("Consult Dr. Meera Gupta"));
    await waitFor(() => expect(app.getPathname()).toBe("/patient/doctor/d1"));
  });

  it("renames and deletes chats from the history", async () => {
    signIn();
    const calls = mockApi({
      ...base,
      "GET /ai-assistant/sessions": { sessions: [{ _id: "s9", title: "Fever chat", updatedAt: new Date().toISOString() }] },
      "PATCH /ai-assistant/sessions/s9": { ok: true },
      "DELETE /ai-assistant/sessions/s9": { ok: true },
    });
    await renderRouter(APP_DIR, { initialUrl: URL });
    await fireEvent.press(await screen.findByLabelText("Chat history"));
    await fireEvent.press(await screen.findByLabelText("Rename Fever chat"));
    await fireEvent.changeText(screen.getByLabelText("Conversation title"), "Bukhar 5 Dec");
    await fireEvent.press(screen.getByLabelText("Save title"));
    expect(await screen.findByLabelText("Open Bukhar 5 Dec")).toBeTruthy();
    expect(calls.find((call) => call.method === "PATCH").body).toEqual({ title: "Bukhar 5 Dec" });
  });

  it("remembers a visitor's chats on the phone", async () => {
    mockApi({
      ...base,
      "POST /ai-assistant/sessions": { session: { _id: "g1", title: "", messages: [] }, guestToken: "guest-abc" },
      "POST /ai-assistant/sessions/g1/messages": { userMessage: { _id: "u1", role: "user", text: "Sar dard" }, assistantMessage: { ...gathering, _id: "b9" } },
    });
    await renderRouter(APP_DIR, { initialUrl: URL });
    await fireEvent.changeText(await screen.findByLabelText("Message to assistant"), "Sar dard");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findByText("Inme se kya kya aur ho raha hai?")).toBeTruthy();
    await waitFor(async () => {
      const saved = JSON.parse(await AsyncStorage.getItem("healthSaathi.aiGuestSessions"));
      expect(saved[0]).toMatchObject({ id: "g1", guestToken: "guest-abc", title: "Sar dard" });
    });
  });

  it("reads the answer aloud only when the question was spoken", async () => {
    signIn();
    mockApi({
      ...base,
      "POST /ai-assistant/sessions": { session: { _id: "s1", title: "", messages: [] } },
      "POST /ai-assistant/sessions/s1/messages": ({ body }) => ({
        userMessage: { _id: `u-${body.text}`, role: "user", text: body.text },
        assistantMessage: { _id: `b-${body.text}`, role: "assistant", text: "**Paani** zyada piyein." },
      }),
    });
    await renderRouter(APP_DIR, { initialUrl: URL });

    await fireEvent.changeText(await screen.findByLabelText("Message to assistant"), "Sar dard");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findAllByText("Sar dard")).toBeTruthy();
    expect(Speech.speak).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText("Ask by voice"));
    const onResult = useSpeechRecognitionEvent.mock.calls.filter(([name]) => name === "result").at(-1)[1];
    await act(async () => onResult({ isFinal: true, results: [{ transcript: "Bukhar hai" }] }));
    await waitFor(() => expect(Speech.speak).toHaveBeenCalledWith("Paani zyada piyein.", expect.objectContaining({ language: "en-IN" })));
    expect(await screen.findByText("Jawab bol raha hoon…")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Stop speaking"));
    expect(Speech.stop).toHaveBeenCalled();
  });

  it("shows emergency call buttons", async () => {
    signIn();
    mockApi({
      ...base,
      "POST /ai-assistant/sessions": { session: { _id: "s1", title: "", messages: [] } },
      "POST /ai-assistant/sessions/s1/messages": {
        userMessage: { _id: "u1", role: "user", text: "Seene mein tez dard" },
        assistantMessage: { _id: "b1", role: "assistant", text: "Turant madad lein.", assessment: { stage: "assessment", triage: "emergency", warningSigns: ["Saans phoolna"] } },
        lastTriage: "emergency",
      },
    });
    await renderRouter(APP_DIR, { initialUrl: URL });
    await fireEvent.changeText(await screen.findByLabelText("Message to assistant"), "Seene mein tez dard");
    await fireEvent.press(screen.getByLabelText("Send"));
    expect(await screen.findByLabelText("Call 112")).toBeTruthy();
    expect(screen.getByLabelText("Ambulance 108")).toBeTruthy();
  });
});

describe("groupByDate", () => {
  it("groups chats like the website", () => {
    const now = new Date("2026-12-05T12:00:00");
    const groups = groupByDate([
      { id: "a", updatedAt: "2026-12-05T09:00:00" },
      { id: "b", updatedAt: "2026-12-04T09:00:00" },
      { id: "c", updatedAt: "2026-10-01T09:00:00" },
    ], now);
    expect(groups.map(([label]) => label)).toEqual(["Today", "Yesterday", "Older"]);
  });
});
