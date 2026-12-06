// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aiApi } from "./api.js";

// The browser's speech recognition and speech synthesis, installed before the page loads.
const browser = vi.hoisted(() => {
  const state = { recognition: null, spoken: [] };
  window.webkitSpeechRecognition = class {
    start() { state.recognition = this; }
    stop() { this.onend?.(); }
    abort() {}
  };
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  window.speechSynthesis = {
    getVoices: () => [{ lang: "en-IN", name: "Indian English" }],
    speak: (utterance) => state.spoken.push(utterance),
    cancel: vi.fn(),
  };
  return state;
});

vi.mock("../api/client.js", () => ({
  API_BASE_URL: "http://localhost:5000/api",
  api: { get: vi.fn().mockResolvedValue({}), post: vi.fn().mockResolvedValue({}), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("./api.js", async (importOriginal) => ({
  ...(await importOriginal()),
  aiApi: {
    status: vi.fn(), listSessions: vi.fn(), createSession: vi.fn(), getSession: vi.fn(), rename: vi.fn(),
    send: vi.fn(), regenerate: vi.fn(), feedback: vi.fn(), remove: vi.fn(),
  },
}));

const { default: AIAssistantPage } = await import("./AIAssistantPage.jsx");
const { default: AppProviders } = await import("../test/AppProviders.jsx");

const renderPage = () => render(
  <AppProviders>
    <MemoryRouter>
      <AIAssistantPage />
    </MemoryRouter>
  </AppProviders>,
);

describe("Asking the AI assistant by voice", () => {
  afterEach(cleanup);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    browser.spoken.length = 0;
    aiApi.status.mockResolvedValue({ mode: "ai" });
    aiApi.createSession.mockResolvedValue({ session: { _id: "s1", title: "New conversation", messages: [] } });
    aiApi.send.mockImplementation(async (id, text) => ({
      userMessage: { _id: `u-${text}`, role: "user", text },
      assistantMessage: { _id: `b-${text}`, role: "assistant", text: "**Paani** zyada piyein." },
    }));
  });

  it("answers a typed question in text only", async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText("Your message"), { target: { value: "Sar dard" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Paani")).toBeInTheDocument();
    expect(browser.spoken).toHaveLength(0);
    expect(screen.queryByText("Jawab bol raha hoon…")).not.toBeInTheDocument();
  });

  it("reads the answer aloud when the question was spoken, and stops on request", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Ask by voice" }));
    await act(async () => browser.recognition.onresult({ results: [[{ transcript: "Bukhar hai" }]] }));

    expect(aiApi.send).toHaveBeenCalledWith("s1", "Bukhar hai", null, null);
    expect(await screen.findByText("Jawab bol raha hoon…")).toBeInTheDocument();
    expect(browser.spoken[0]).toMatchObject({ text: "Paani zyada piyein.", lang: "en-IN" });

    fireEvent.click(screen.getByRole("button", { name: "Stop speaking" }));
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    expect(screen.queryByText("Jawab bol raha hoon…")).not.toBeInTheDocument();
  });
});
