// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AIAssistantPage from "./AIAssistantPage.jsx";
import AppProviders from "../test/AppProviders.jsx";
import { aiApi } from "./api.js";

vi.mock("../api/client.js", () => ({
  API_BASE_URL: "http://localhost:5000/api",
  api: { get: vi.fn().mockResolvedValue({}), post: vi.fn().mockResolvedValue({}), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("./api.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    aiApi: {
      status: vi.fn(), listSessions: vi.fn(), createSession: vi.fn(), getSession: vi.fn(), rename: vi.fn(),
      send: vi.fn(), regenerate: vi.fn(), feedback: vi.fn(), remove: vi.fn(),
    },
  };
});

const assessment = {
  stage: "assessment",
  triage: "self_care",
  possibleConditions: [{ name: "Viral fever", likelihood: "medium", why: "fever, body ache" }],
  tests: [{ name: "CBC with platelets", why: "check infection" }],
  medicines: [{
    name: "Paracetamol 500 mg", dose: "1 tablet every 6 hours", howToTake: "After food", duration: "3 days",
    requiresPrescription: false, caution: "Max 4 a day", products: [{ id: "med-1", name: "Dolo 650", price: 30 }],
    alternatives: [{ name: "Calpol 500", price: 15 }],
  }],
  interactionWarnings: ["Paracetamol 500 mg + Warfarin: serious interaction — do not take together without a doctor."],
  homeRemedies: ["Drink plenty of water"],
  warningSigns: ["Fever above 103°F"],
  specialist: "General Physician",
  doctors: [{ id: "doc-1", name: "Dr. Mehta", specialization: "General Physician", fee: 300 }],
  learnedFrom: [{ condition: "Viral fever", cases: 12, doctors: 4 }],
};

const renderPage = () => render(
  <AppProviders>
    <MemoryRouter>
      <AIAssistantPage />
    </MemoryRouter>
  </AppProviders>,
);

const sendMessage = (text) => {
  fireEvent.change(screen.getByLabelText("Your message"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
};

describe("AI assistant page", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    aiApi.status.mockResolvedValue({ mode: "ai", learnedConditions: 3, casesLearned: 40 });
    aiApi.createSession.mockResolvedValue({ session: { _id: "s1", title: "New conversation", messages: [] }, guestToken: "guest-1" });
    aiApi.send.mockResolvedValue({
      lastTriage: "self_care",
      userMessage: { _id: "m1", role: "user", text: "2 din se bukhar hai" },
      assistantMessage: { _id: "m2", role: "assistant", text: "Ye **viral bukhar** ho sakta hai.", engine: "claude", assessment },
    });
    aiApi.feedback.mockResolvedValue({ feedback: { helpful: true } });
    aiApi.regenerate.mockResolvedValue({
      lastTriage: "self_care",
      assistantMessage: { _id: "m2", role: "assistant", text: "Naya jawab", engine: "claude", assessment },
    });
  });

  it("chats, keeps the conversation in the history sidebar and shows the assessment", async () => {
    renderPage();
    expect(await screen.findByText("Claude")).toBeInTheDocument();

    sendMessage("2 din se bukhar hai");

    expect(await screen.findByText("viral bukhar")).toBeInTheDocument();
    expect(aiApi.createSession).toHaveBeenCalledWith({ forSelf: true }, null);
    expect(aiApi.send).toHaveBeenCalledWith("s1", "2 din se bukhar hai", null, "guest-1");

    // Visitors' chats are remembered in this browser and listed in the sidebar.
    const history = screen.getByRole("complementary", { name: "Chat history" });
    expect(within(history).getByText("Today")).toBeInTheDocument();
    expect(within(history).getByRole("button", { name: "2 din se bukhar hai" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("hs_ai_guest_sessions"))[0]).toMatchObject({ id: "s1", guestToken: "guest-1" });

    expect(screen.getByText("CBC with platelets")).toBeInTheDocument();
    expect(screen.getByText(/Isi salt ke brand: Calpol 500 ₹15/)).toBeInTheDocument();
    expect(screen.getByText("Sabse zyada milta hai")).toBeInTheDocument();
    expect(screen.getAllByText("Abhi ghar par dekhbhaal kaafi hai").length).toBeGreaterThan(0);
    expect(screen.getByText(/Warfarin: serious interaction/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Dolo 650/ })).toHaveAttribute("href", "/medicines/med-1");
    expect(screen.getByRole("link", { name: /Dr. Mehta/ })).toHaveAttribute("href", "/doctors/doc-1");

    fireEvent.click(screen.getByRole("button", { name: "Helpful" }));
    expect(await screen.findByText(/AI isse seekhta hai/)).toBeInTheDocument();
    expect(aiApi.feedback).toHaveBeenCalledWith("s1", "m2", { helpful: true, comment: "" }, null, "guest-1");

    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    expect(await screen.findByText("Naya jawab")).toBeInTheDocument();
  });

  it("explains what was wrong with a thumbs-down", async () => {
    aiApi.feedback.mockResolvedValue({ feedback: { helpful: false, comment: "Too long" } });
    renderPage();
    sendMessage("2 din se bukhar hai");
    await screen.findByText("viral bukhar");

    fireEvent.click(screen.getByRole("button", { name: "Not helpful" }));
    fireEvent.change(screen.getByLabelText("What was wrong"), { target: { value: "Too long" } });
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByText(/AI isse seekhta hai/)).toBeInTheDocument();
    expect(aiApi.feedback).toHaveBeenCalledWith("s1", "m2", { helpful: false, comment: "Too long" }, null, "guest-1");
  });

  it("shows emergency call buttons when the assistant flags an emergency", async () => {
    aiApi.send.mockResolvedValue({
      lastTriage: "emergency",
      userMessage: { _id: "m1", role: "user", text: "seene mein dard" },
      assistantMessage: {
        _id: "m2", role: "assistant", engine: "safety", text: "Ye emergency ho sakti hai.",
        assessment: { stage: "emergency", triage: "emergency", emergencyReasons: ["Chest pain or pressure"], homeRemedies: [], warningSigns: [] },
      },
    });
    renderPage();
    sendMessage("seene mein dard");

    expect(await screen.findByText("Ye emergency ho sakti hai.")).toBeInTheDocument();
    expect(screen.getAllByText("Emergency — abhi hospital jaayein").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Call 112" })).toHaveAttribute("href", "tel:112");
  });

  it("answers the assistant's questions with taps", async () => {
    aiApi.send
      .mockResolvedValueOnce({
        lastTriage: "see_doctor_soon",
        userMessage: { _id: "m1", role: "user", text: "khansi hai" },
        assistantMessage: {
          _id: "m2", role: "assistant", engine: "basic", text: "Samajh gaya.",
          assessment: {
            stage: "gathering", triage: "see_doctor_soon", followUpQuestions: ["Kya wazan kam bhi hai?"],
            checkSymptoms: ["wazan kam", "raat ko pasina"], askDuration: true,
          },
        },
      })
      .mockResolvedValueOnce({
        lastTriage: "see_doctor_soon",
        userMessage: { _id: "m3", role: "user", text: "Ye bhi hai: raat ko pasina. 2 hafte se." },
        assistantMessage: { _id: "m4", role: "assistant", engine: "basic", text: "Doctor ko dikhayein.", assessment: { stage: "assessment", triage: "see_doctor_soon" } },
      });
    renderPage();
    sendMessage("khansi hai");
    await screen.findByText("Samajh gaya.");

    // The questions become tappable choices instead of a list to answer by typing.
    expect(screen.queryByText("Kya wazan kam bhi hai?")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "raat ko pasina" }));
    fireEvent.click(screen.getByRole("button", { name: "1 hafte se zyada" }));
    fireEvent.click(screen.getByRole("button", { name: /Jawab bhejein/ }));

    expect(await screen.findByText("Doctor ko dikhayein.")).toBeInTheDocument();
    expect(aiApi.send).toHaveBeenLastCalledWith("s1", "Ye bhi hai: raat ko pasina. 2 hafte se.", null, "guest-1");
  });

  it("reopens a saved conversation from the sidebar", async () => {
    localStorage.setItem("hs_ai_guest_sessions", JSON.stringify([{ id: "old", guestToken: "g-old", title: "Purani khansi", updatedAt: new Date().toISOString() }]));
    aiApi.getSession.mockResolvedValue({
      session: { _id: "old", title: "Purani khansi", messages: [{ _id: "x1", role: "user", text: "khansi hai" }, { _id: "x2", role: "assistant", text: "Kitne din se?", assessment: { stage: "gathering" } }] },
    });
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Purani khansi" }));
    expect(await screen.findByText("Kitne din se?")).toBeInTheDocument();
    expect(aiApi.getSession).toHaveBeenCalledWith("old", null, "g-old");
  });
});
