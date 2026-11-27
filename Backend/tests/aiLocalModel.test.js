import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { askLocalModel, LocalModelUnavailableError, localModelReady } from "../ai-assistant/services/ollama.js";
import { buildClinicNotes, localModeFor, localReply } from "../ai-assistant/services/localEngine.js";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.OLLAMA_MODEL;
});

const reply = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => body, text: async () => "" });

test("the local model is off unless OLLAMA_MODEL is set", async () => {
  await assert.rejects(askLocalModel({ messages: [] }), LocalModelUnavailableError);
  assert.equal(await localModelReady(), false);
});

test("returns the local model's reply and fails cleanly when Ollama is down or empty", async () => {
  process.env.OLLAMA_MODEL = "qwen2.5:7b";
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url, body: JSON.parse(options.body) };
    return reply({ message: { content: "  Aapko viral bukhar ho sakta hai.  " } })();
  };
  assert.equal(await askLocalModel({ messages: [{ role: "user", content: "bukhar" }] }), "Aapko viral bukhar ho sakta hai.");
  assert.equal(sent.url, "http://127.0.0.1:11434/api/chat");
  assert.equal(sent.body.model, "qwen2.5:7b");
  assert.equal(sent.body.stream, false);

  globalThis.fetch = async () => { throw new Error("connect ECONNREFUSED"); };
  await assert.rejects(askLocalModel({ messages: [] }), LocalModelUnavailableError);
  globalThis.fetch = reply({ message: { content: "" } });
  await assert.rejects(askLocalModel({ messages: [] }), LocalModelUnavailableError);
  globalThis.fetch = reply({}, false);
  await assert.rejects(askLocalModel({ messages: [] }), LocalModelUnavailableError);
});

test("knows when Ollama has the configured model", async () => {
  process.env.OLLAMA_MODEL = "qwen2.5:7b";
  globalThis.fetch = reply({ models: [{ name: "qwen2.5:7b" }] });
  assert.equal(await localModelReady(), true);
  globalThis.fetch = reply({ models: [{ name: "llama3.2:latest" }] });
  assert.equal(await localModelReady(), false);
});

test("writes final assessments and unknown questions, keeps check-up questions and Q&A answers as they are", () => {
  assert.equal(localModeFor("model_assessment"), "explain");
  assert.equal(localModeFor("rules_assessment"), "explain");
  assert.equal(localModeFor("unknown"), "answer");
  assert.equal(localModeFor("medicine"), "answer");
  assert.equal(localModeFor("model_questions"), null);
  assert.equal(localModeFor("known_answer"), null);
});

const assessment = {
  reply: "TB ho sakta hai.",
  basis: "model_assessment",
  assessment: {
    stage: "assessment", triage: "see_doctor_soon",
    possibleConditions: [{ name: "Tuberculosis", why: "Milte lakshan: khansi, wazan kam" }, { name: "Pneumonia" }],
    medicines: [{ name: "TB ki dawaiyan", requiresPrescription: true }], homeRemedies: ["Munh dhakein", "Ghar hawadar rakhein"],
    warningSigns: ["Khoon ki ulti"], specialist: "Pulmonologist",
  },
};

test("notes explain the trained model's assessment, or give reference facts for an open question", () => {
  const explain = buildClinicNotes({ mode: "explain", basic: assessment, profile: { age: 40, allergies: ["penicillin"] } });
  assert.match(explain, /The patient is 40 years old, allergic to penicillin\./);
  assert.match(explain, /it may be Tuberculosis\. Milte lakshan: khansi, wazan kam\. Less likely: Pneumonia\./);
  assert.match(explain, /see a doctor within 1–2 days/);
  assert.match(explain, /Munh dhakein; Ghar hawadar rakhein/);
  assert.match(explain, /need a doctor's prescription/);
  assert.match(explain, /Doctor to see: Pulmonologist/);

  const answer = buildClinicNotes({
    mode: "answer",
    basic: { basis: "unknown", assessment: { stage: "gathering", triage: "self_care" } },
    knownAnswer: { answer: "Thyroid ki goli khaali pet lein.", similarity: 0.4 },
    mentionedMedicines: [{ name: "Dolo 650", composition: "Paracetamol (650mg)", uses: "fever" }],
  });
  assert.match(answer, /Thyroid ki goli khaali pet lein\./);
  assert.match(answer, /Dolo 650 contains Paracetamol \(650mg\); used for fever/);
  assert.doesNotMatch(answer, /Assessment/);
});

test("sends rules, recent chat and the patient's language; skips replies it shouldn't write", async () => {
  process.env.OLLAMA_MODEL = "qwen2.5:7b";
  let body;
  globalThis.fetch = async (_url, options) => {
    body = JSON.parse(options.body);
    return reply({ message: { content: "URGENCY: see doctor\nAapko TB ho sakta hai. Home care: munh dhakein." } })();
  };
  const history = [
    { role: "assistant", text: "Namaste" },
    { role: "user", text: "khansi hai, mera number 9876543210" },
    { role: "assistant", text: "Kab se?" },
  ];
  const text = await localReply({ history, text: "2 hafte se", language: "hinglish", profile: {}, basic: assessment, mentionedMedicines: [] });
  // Copied labels are removed.
  assert.equal(text, "Aapko TB ho sakta hai. munh dhakein.");
  assert.equal(body.messages[0].role, "system");
  assert.equal(body.messages[1].role, "user");
  assert.match(body.messages[1].content, /\[phone\]/);
  const last = body.messages.at(-1).content;
  assert.match(last, /never quote them/);
  assert.match(last, /Reply in Hinglish/);
  assert.match(last, /Patient: 2 hafte se/);

  // A reply in the wrong script is dropped.
  globalThis.fetch = reply({ message: { content: "आपको टीबी हो सकता है।" } });
  assert.equal(await localReply({ history: [], text: "khansi", language: "hinglish", basic: assessment }), null);

  // Check-up questions are not sent to the model at all.
  let called = false;
  globalThis.fetch = async () => { called = true; return reply({ message: { content: "x" } })(); };
  assert.equal(await localReply({ history: [], text: "khansi", language: "hinglish", basic: { basis: "model_questions", assessment: { stage: "gathering" } } }), null);
  assert.equal(called, false);
});
